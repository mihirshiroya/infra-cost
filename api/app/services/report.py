import json
from decimal import Decimal
from app.domain.money import usd
from app.domain.pricing import totals, display
from app.fixtures import today


def rows(db, sid):
    results = []
    for record in db.execute("select payload from resources where scan_id=?", (sid,)):
        item = json.loads(record[0])
        if item["cost"] is not None:
            item["cost"] = Decimal(item["cost"])
        results.append(item)
    return results


def report(db, q="", provider="", team="", type="", state=""):
    scan = db.execute("select * from scans order by id desc").fetchone()
    last = db.execute("select * from scan_attempts order by id desc").fetchone()
    sid = scan["id"] if scan else None
    error = last["error"] if last else None
    items = rows(db, sid)
    filters = dict(provider=provider, team=team, type=type, state=state)
    selected = [
        r
        for r in items
        if all(not v or r[k] == v for k, v in filters.items())
        and q.casefold() in (r["name"] + " " + r["id"]).casefold()
    ]

    def sums(group):
        return (
            totals(group, today)
            if scan
            else dict(complete=False, spent=None, projected=None)
        )

    summary = sums(selected)
    split = {
        p: display(sums([r for r in selected if r["provider"] == p]))
        for p in ("aws", "azure")
    }
    groups = {}
    for field in ("provider", "team", "type"):
        groups[field] = {}
        for name in sorted({r[field] for r in selected}):
            subset = [r for r in selected if r[field] == name]
            part = sums(subset)
            share = None
            if summary["spent"]:
                share = str(round(part["spent"] * 100 / summary["spent"], 1))
            groups[field][name] = display(part) | dict(count=len(subset), share=share)
    trend = []
    running = Decimal(0)
    if summary["complete"]:
        for n in range(1, today.day):
            date = str(today.replace(day=n))
            daily = sum((Decimal(r["daily"][date]) for r in selected), Decimal(0))
            running += daily
            trend.append(dict(date=date, cost=usd(daily), cumulative=usd(running)))
    findings = []
    for record in db.execute("select payload from findings where scan_id=?", (sid,)):
        f = json.loads(record[0])
        if f["saving"] is not None:
            f["saving"] = Decimal(f["saving"])
        findings.append(f)
    findings.sort(key=lambda f: f["saving"] or 0, reverse=True)
    budgets = []
    for b in db.execute("select * from budgets"):
        scope = b["scope"]
        t = sums([r for r in items if scope in ("global", r["provider"])])
        diff = t["projected"] - Decimal(b["amount"]) if t["complete"] else None
        budgets.append(dict(b) | display(t) | dict(overrun=usd(diff)))
    alerts = [dict(a) for a in db.execute("select * from alerts where resolved=0")]
    meta = dict(
        scan_id=sid,
        complete=summary["complete"],
        state="no_data"
        if not scan
        else "Pending"
        if today.day == 1
        else "ready"
        if summary["complete"]
        else "incomplete",
        stale=bool(scan and error),
        error=error,
        simulated_date=str(today),
        last_success_at=scan["created"] if scan else None,
        providers=json.loads(last["providers"]) if last else {},
    )
    return (
        meta,
        dict(
            summary=display(summary) | dict(split=split, trend=trend, groups=groups),
            resources=[r | dict(cost=usd(r["cost"])) for r in selected],
            findings=[f | dict(saving=usd(f["saving"])) for f in findings],
            budgets=budgets,
            alerts=alerts,
        ),
        findings,
    )
