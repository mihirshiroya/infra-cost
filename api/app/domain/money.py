from decimal import Decimal, ROUND_HALF_UP
import re


def parse(value: str) -> Decimal:
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", value):
        raise ValueError("Expected unsigned decimal string")
    return Decimal(value)


def usd(value: Decimal | None):
    return (
        None
        if value is None
        else str(value.quantize(Decimal(".01"), rounding=ROUND_HALF_UP))
    )
