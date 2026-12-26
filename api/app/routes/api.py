from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.db.repo import connect, default_budget
from app.domain.budgets import limit
from app.domain.waste import preview
from app.domain.pricing import totals
from app.fixtures import today
from app.seed.writer import seed
from app.services.scan import scan, Busy, Failed, evaluate, lock
from app.services.report import report, rows

router = APIRouter()


@router.post("/scans")
def run():
    try:
        return dict(scan_id=scan())
    except Busy:
        raise HTTPException(409, "Scan in progress")
    except Failed as e:
        raise HTTPException(503, str(e))


def check(meta, scan_id):
    if scan_id != meta["scan_id"]:
        raise HTTPException(409, "Report changed. Refresh and retry.")


@router.get("/resources/{key}")
def detail(key: str, scan_id: int):
    with connect() as db:
        db.execute("BEGIN")
        meta, data, _ = report(db)
        check(meta, scan_id)
        for row in data["resources"]:
            if row["key"] == key:
                return meta | dict(
                    resource=row,
                    finding=next(f for f in data["findings"] if f["key"] == key),
                )
        raise HTTPException(404, "Unknown resource")


class Selection(BaseModel):
    scan_id: int
    keys: list[str]


@router.post("/preview")
def estimate(body: Selection):
    with connect() as db:
        db.execute("BEGIN")
        meta, _, findings = report(db)
        check(meta, body.scan_id)
        base = totals(rows(db, body.scan_id), today)["projected"]
        try:
            return meta | preview(findings, body.keys, base)
        except ValueError as e:
            raise HTTPException(422, str(e))


class Budget(BaseModel):
    amount: str


@router.put("/budgets/{scope}")
def budget(scope: str, body: Budget):
    try:
        limit(scope, body.amount)
    except ValueError as e:
        raise HTTPException(422, str(e))
    with connect() as db:
        db.execute(
            "insert into budgets(scope,amount) values(?,?) on conflict(scope) do update set amount=excluded.amount",
            (scope, body.amount),
        )
        sid = db.execute("select max(id) from scans").fetchone()[0]
        if sid:
            evaluate(db, rows(db, sid))
        return {"saved": True}


@router.post("/alerts/{alert_id}/ack")
def acknowledge(alert_id: int):
    with connect() as db:
        if not db.execute(
            "update alerts set acknowledged=1 where id=? and resolved=0", (alert_id,)
        ).rowcount:
            raise HTTPException(404, "No active alert")
        return {"acknowledged": True}


class Confirmation(BaseModel):
    confirm: Literal["RESET"]


@router.post("/demo/reset")
def reset(body: Confirmation):
    if not lock.acquire(False):
        raise HTTPException(409, "Scan in progress")
    try:
        seed()
        with connect() as db:
            for table in (
                "alerts",
                "budgets",
                "findings",
                "daily_costs",
                "daily_usage",
                "resources",
                "scan_attempts",
                "scans",
            ):
                db.execute(f"delete from {table}")
            default_budget(db)
        return {"reset": True}
    finally:
        lock.release()


@router.get("/{section}")
def read(
    section: Literal["summary", "resources", "findings", "budgets", "alerts"],
    q: str = "",
    provider: str = "",
    team: str = "",
    type: str = "",
    state: str = "",
):
    with connect() as db:
        db.execute("BEGIN")
        meta, data, _ = (
            report(db, q, provider, team, type, state)
            if section in ("summary", "resources")
            else report(db)
        )
        return meta | {section: data[section]}
