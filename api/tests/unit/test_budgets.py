from app.domain.budgets import limit, status, transition
from app.fixtures import today
from decimal import Decimal
import pytest


def test_precedence():
    assert [
        status(Decimal("132.5"), 265, limit("global", s)) for s in ("250", "130", "300")
    ] == ["Forecast over", "Exceeded", "On track"]
    assert status(80, 95, 100) == "Warning"
    for scope, value in [("aws", "0"), ("azure", "-1"), ("other", "1")]:
        with pytest.raises(ValueError):
            limit(scope, value)


def test_transition():
    a = transition(None, "Warning", today)
    a["acknowledged"] = True
    assert transition(a, "Warning", today) is a
    assert transition(a, None, today) is a
    assert transition(a, "On track", today) is None
    assert not transition(a, "Exceeded", today)["acknowledged"]
    assert not transition(a, "Warning", today.replace(month=5))["acknowledged"]
