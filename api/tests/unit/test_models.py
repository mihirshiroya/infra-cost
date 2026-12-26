import pytest
from app.domain.models import Compute, Disk, Rate, Resource
from app.domain.money import parse, usd

day = dict(date="2026-04-01", hours=None, cpu_pct=None, network_mb=None)
fields = dict(
    id="a",
    name="test",
    region="us",
    scope="demo",
    sku="x",
    team="y",
    state="running",
    type="compute",
)


@pytest.mark.parametrize(
    "key,value",
    [
        ("hours", -1),
        ("hours", 25),
        ("network_mb", -1),
        ("cpu_pct", -1),
        ("cpu_pct", 101),
    ],
)
def test_bounds(key, value):
    with pytest.raises(ValueError):
        Compute(**(day | {key: value}))


def test_shape():
    assert Compute(**day).hours is None
    assert (
        Disk(
            date=day["date"], provisioned_gb=None, unattached_all_day=None
        ).provisioned_gb
        is None
    )
    with pytest.raises(ValueError):
        Disk(date=day["date"], provisioned_gb=-1, unattached_all_day=True)
    with pytest.raises(ValueError):
        Resource(**fields, days=[day, day])
    r = Resource(**fields, days=[day])
    assert r.key("aws") != r.key("azure")
    for unit in ("GB-month", "seconds"):
        with pytest.raises(ValueError):
            Rate(
                provider="aws",
                region="us",
                type="compute",
                sku="x",
                unit=unit,
                price="1",
            )


def test_money():
    assert usd(parse("1.005")) == "1.01"
    for x in (1.1, "NaN", "-1"):
        with pytest.raises(ValueError):
            parse(x)
