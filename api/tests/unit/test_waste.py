from decimal import Decimal
import pytest
from app.domain.waste import assess, preview
from app.fixtures import rates, today
from app.domain.pricing import price, totals
from app.seed.writer import snapshots


def test_findings():
    pairs = [(s.provider, r) for s in snapshots() for r in s.resources]
    rows = [price(p, r, rates, today) for p, r in pairs]
    findings = [assess(p, r, row["rate"], today) for (p, r), row in zip(pairs, rows)]
    flags = {f["name"]: f["key"] for f in findings if f["outcome"] == "flagged"}
    assert set(flags) == {"AWS dev", "Azure archive"}
    assert preview(
        findings, list(flags.values()) * 2, totals(rows, today)["projected"]
    ) == dict(savings="39.00", estimate="226.00")
    with pytest.raises(ValueError):
        preview(findings, ["unknown"], 265)
    with pytest.raises(ValueError):
        preview(findings, [], None)
    disk = pairs[-1][1]
    disk.attached = True
    assert assess("azure", disk, None, today)["outcome"] == "healthy"


@pytest.mark.parametrize(
    "field,value,expected",
    [
        ("cpu_pct", 5, "healthy"),
        ("cpu_pct", 12, "healthy"),
        ("network_mb", 100, "healthy"),
        ("cpu_pct", None, "insufficient_data"),
        ("hours", 23, "healthy"),
    ],
)
def test_daily(field, value, expected):
    r = snapshots()[0].resources[1]
    r.days = r.days[-6:]
    assert assess("aws", r, None, today)["outcome"] == "insufficient_data"
    setattr(r.days[-1], field, Decimal(value) if value is not None else None)
    assert assess("aws", r, None, today)["outcome"] == expected
