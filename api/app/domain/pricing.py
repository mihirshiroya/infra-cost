from calendar import monthrange
from decimal import Decimal as D
from app.domain.money import usd


def price(provider, r, rates, today):
    length = monthrange(today.year, today.month)[1]
    compute = r.type == "compute"
    rate = next(
        (
            x.price
            for x in rates
            if (x.provider, x.region, x.type, x.sku)
            == (provider, r.region, r.type, r.sku)
        ),
        None,
    )
    days = [d for d in r.days if today.replace(day=1) <= d.date < today]
    usage = {
        d.date.isoformat(): (D(0) if r.state in ("stopped", "deallocated") else d.hours)
        if compute
        else d.provisioned_gb
        for d in days
    }
    divisor = 1 if compute else length
    daily = {
        k: None if v is None or rate is None else v * rate / divisor
        for k, v in usage.items()
    }
    status = (
        "Pending"
        if today.day == 1
        else "Unpriced"
        if rate is None
        else "Incomplete"
        if len(days) != today.day - 1 or None in usage.values()
        else "Priced"
    )
    quantity = (
        sum(usage.values(), D(0))
        if len(days) == today.day - 1 and None not in usage.values() and days
        else None
    )
    cost = quantity * rate / divisor if status == "Priced" else None
    return dict(
        rate=rate,
        quantity=quantity,
        unit="hours" if compute else "GB-days",
        formula="hours × hourly rate"
        if compute
        else f"GB-days × monthly rate / {length}",
        daily=daily,
        status=status,
        cost=cost,
    )


def totals(rows, today):
    complete = today.day > 1 and all(r["cost"] is not None for r in rows)
    spent = sum((r["cost"] for r in rows), D(0)) if complete else None
    length = monthrange(today.year, today.month)[1]
    return dict(
        complete=complete,
        spent=spent,
        projected=spent * length / (today.day - 1) if complete else None,
    )


def display(t):
    return dict(
        complete=t["complete"], spent=usd(t["spent"]), projected=usd(t["projected"])
    )
