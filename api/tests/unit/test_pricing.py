from app.domain.pricing import price, totals, display, D
from app.fixtures import today, rates
from app.seed.writer import snapshots


def baseline():
    return [
        price(s.provider, r, rates, today) for s in snapshots() for r in s.resources
    ]


def test_reconcile():
    rows = baseline()
    for group, spent, forecast in [
        (rows[:3], "59.00", "118.00"),
        (rows[3:], "73.50", "147.00"),
        (rows, "132.50", "265.00"),
    ]:
        assert display(totals(group, today)) == dict(
            complete=True, spent=spent, projected=forecast
        )
    assert rows[-1]["cost"] == D("1.50")
    assert display(totals([{"cost": D(".004")}] * 3, today))["spent"] == "0.01"


def test_missing():
    r = snapshots()[0].resources[0]

    def calculate():
        return price("aws", r, rates, today)

    r.days[0].cpu_pct = None
    assert calculate()["cost"] == 36
    r.days[0].hours = None
    assert calculate()["cost"] is None
    r.state = "stopped"
    assert calculate()["cost"] == 0
    r.sku = "unknown"
    assert calculate()["status"] == "Unpriced"
    assert not totals([calculate()], today)["complete"]
    assert price("aws", r, rates, today.replace(day=1))["status"] == "Pending"


def test_leap():
    r = snapshots()[0].resources[-1]
    for d in r.days:
        d.date = d.date.replace(year=2024, month=2)
    assert (
        price("aws", r, rates, today.replace(year=2024, month=2))["cost"] == D(150) / 29
    )
