from decimal import Decimal, ROUND_HALF_UP, localcontext
import re


def parse(value: str) -> Decimal:
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", value):
        raise ValueError("Expected unsigned decimal string")
    return Decimal(value)


def usd(value: Decimal | None):
    if value is None:
        return None
    with localcontext() as ctx:
        ctx.prec = max(ctx.prec, value.adjusted() + 4)
        return str(value.quantize(Decimal(".01"), rounding=ROUND_HALF_UP))
