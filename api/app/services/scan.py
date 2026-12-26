import json
from datetime import datetime, UTC
from decimal import Decimal
from threading import Lock
from app.db.repo import connect
from app.ingest import s3_reader, blob_reader
from app.domain.pricing import price, totals
from app.domain.waste import assess
from app.domain.budgets import status, transition
from app.fixtures import today, scenario, table, rates

lock = Lock()


class Busy(Exception):
    pass


class Failed(Exception):
    pass


def dump(x):
    return json.dumps(x, default=str)


def evaluate(db, rows):
    for budget in db.execute("select * from budgets").fetchall():
        scope = budget["scope"]
        t = totals([r for r in rows if scope in ("global", r["provider"])], today)
        current = status(t["spent"], t["projected"], Decimal(budget["amount"]))
        db.execute("update budgets set status=? where scope=?", (current, scope))
        active = db.execute(
            "select * from alerts where scope=? and resolved=0", (scope,)
        ).fetchone()
        new = transition(active, current, today)
        if new is active:
            continue
        if active:
            db.execute("update alerts set resolved=1 where id=?", (active["id"],))
        if new:
            db.execute(
                "insert into alerts(scope,month,status) values(?,?,?)",
                (scope, new["month"], current),
            )


def publish(db, pair):
    sid = db.execute(
        "insert into scans(revision,rate_version,simulated_date,created) values(?,?,?,?)",
        (
            pair[0].revision,
            table["version"],
            today.isoformat(),
            datetime.now(UTC).isoformat(),
        ),
    ).lastrowid
    rows = []
    for s in pair:
        p = s.provider
        for r in s.resources:
            key = r.key(p)
            item = price(p, r, rates, today)
            finding = assess(p, r, item["rate"], today)
            rows.append(dict(provider=p, cost=item["cost"]))
            payload = (
                r.model_dump(exclude={"days"})
                | item
                | dict(provider=p, key=key, source="S3" if p == "aws" else "Blob")
                | dict(
                    size=(
                        str(max(r.days, key=lambda d: d.date).provisioned_gb) + " GB"
                        if r.type == "disk"
                        and r.days
                        and max(r.days, key=lambda d: d.date).provisioned_gb is not None
                        else r.sku
                    )
                )
            )
            db.execute(
                "insert into resources values(?,?,?,?,?,?,?,?,?)",
                (
                    sid,
                    key,
                    p,
                    r.scope,
                    r.region,
                    r.type,
                    r.id,
                    text(item["cost"]),
                    dump(payload),
                ),
            )
            for d in r.days:
                db.execute(
                    "insert into daily_usage values(?,?,?,?)",
                    (sid, key, str(d.date), d.model_dump_json()),
                )
            for date, cost in item["daily"].items():
                db.execute(
                    "insert into daily_costs values(?,?,?,?)",
                    (sid, key, date, text(cost)),
                )
            db.execute(
                "insert into findings values(?,?,?,?)",
                (sid, key, text(finding["saving"]), dump(finding)),
            )
    evaluate(db, rows)
    return sid


def text(value):
    return str(value) if value is not None else None


def scan():
    if not lock.acquire(False):
        raise Busy
    providers = {}
    pair = []
    try:
        for p, reader in (("aws", s3_reader), ("azure", blob_reader)):
            try:
                s = reader.read()
                if (
                    s.provider != p
                    or s.scenario != scenario["scenario"]
                    or not s.resources
                    or len({r.key(p) for r in s.resources}) != len(s.resources)
                ):
                    raise ValueError("Invalid snapshot")
                pair.append(s)
                providers[p] = "ok"
            except Exception as error:
                providers[p] = type(error).__name__
        if len(pair) != 2:
            raise Failed("Snapshot unavailable or invalid")
        if pair[0].revision != pair[1].revision:
            providers = dict(aws="mismatch", azure="mismatch")
            raise Failed("Snapshot revision mismatch")
        with connect() as db:
            sid = publish(db, pair)
            db.execute(
                "insert into scan_attempts(scan_id,providers) values(?,?)",
                (sid, dump(providers)),
            )
            return sid
    except Exception as error:
        message = (
            str(error) if isinstance(error, Failed) else "Scan could not be published"
        )
        with connect() as db:
            db.execute(
                "insert into scan_attempts(providers,error) values(?,?)",
                (dump(providers), message),
            )
        raise Failed(message) from error
    finally:
        lock.release()
