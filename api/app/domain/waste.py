from datetime import timedelta
from decimal import Decimal
from app.domain.money import usd


def assess(provider, r, rate, today):
    compute = r.type == "compute"
    failed = (
        r.state != "running" if compute else r.attached is True or r.state != "detached"
    )
    missing = ["attached"] if not compute and r.attached is None else []
    days = {d.date: d for d in r.days}
    evidence = []
    for i in range(7, 0, -1):
        date = today - timedelta(days=i)
        d = days.get(date)
        evidence.append(d.model_dump(mode="json") if d else {"date": str(date)})
        if not d:
            missing.append(str(date))
            continue
        checks = (
            {
                "hours": lambda x: x == 24,
                "cpu_pct": lambda x: x < 5,
                "network_mb": lambda x: x < 100,
            }
            if compute
            else {"unattached_all_day": bool}
        )
        for field, test in checks.items():
            value = getattr(d, field)
            if value is None:
                missing.append(f"{date} {field}")
            elif not test(value):
                failed = True
    outcome = "healthy" if failed else "insufficient_data" if missing else "flagged"
    quantity = (
        720
        if compute
        else getattr(days.get(today - timedelta(days=1)), "provisioned_gb", None)
    )
    saving = (
        quantity * rate
        if outcome == "flagged" and rate is not None and quantity is not None
        else None
    )
    return dict(
        key=r.key(provider),
        name=r.name,
        outcome=outcome,
        evidence=evidence,
        missing=missing,
        rule="idle" if compute else "unattached",
        threshold="24 hours, CPU < 5%, network < 100 MB every day"
        if compute
        else "Detached all day for seven days and still detached",
        action="Verify ownership, scheduled jobs and standby requirements before stopping."
        if compute
        else "Verify backups, ownership and retention before removal.",
        risk="Service interruption" if compute else "Permanent data loss",
        saving=saving,
    )


def preview(findings, keys, baseline):
    choices = {
        f["key"]: f["saving"]
        for f in findings
        if f["outcome"] == "flagged" and f["saving"] is not None
    }
    selected = set(keys)
    if baseline is None or selected - choices.keys():
        raise ValueError("A complete baseline and valid findings are required")
    savings = sum((choices[k] for k in selected), Decimal(0))
    return dict(savings=usd(savings), estimate=usd(baseline - savings))
