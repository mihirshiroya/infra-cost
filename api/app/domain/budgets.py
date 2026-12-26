from decimal import Decimal
from app.domain.money import parse


def limit(scope, value):
    amount = parse(value)
    if scope not in ("global", "aws", "azure") or amount <= 0:
        raise ValueError("Invalid budget scope or amount")
    return amount


def status(spent, projected, amount):
    if spent is None or projected is None:
        return None
    if spent >= amount:
        return "Exceeded"
    if projected > amount:
        return "Forecast over"
    if spent >= amount * Decimal(".8"):
        return "Warning"
    return "On track"


def transition(active, current, today):
    month = today.strftime("%Y-%m")
    if current is None:
        return active
    if current == "On track":
        return None
    if active and active["month"] == month and active["status"] == current:
        return active
    return dict(month=month, status=current, acknowledged=False)
