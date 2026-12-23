from decimal import Decimal, InvalidOperation

from ledger.constants import MAX_MONEY, MIN_POSITIVE_MONEY


def parse_peso_amount(value: str | Decimal | int) -> Decimal:
    """Parse a peso amount without using binary floats."""
    if isinstance(value, float):
        raise ValueError("Floats are not allowed for money.")
    try:
        amount = value if isinstance(value, Decimal) else Decimal(str(value))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError("Amount is not a valid peso value.") from exc
    if amount != amount.quantize(Decimal("0.01")):
        raise ValueError("Amounts may have at most two decimal places.")
    if abs(amount) > MAX_MONEY:
        raise ValueError("Amount exceeds Decimal(12,2).")
    return amount.quantize(Decimal("0.01"))


def require_positive_amount(value: str | Decimal | int) -> Decimal:
    amount = parse_peso_amount(value)
    if amount < MIN_POSITIVE_MONEY:
        raise ValueError("Amount must be greater than zero.")
    return amount


def pesos_to_centavos(amount: Decimal) -> int:
    quantized = parse_peso_amount(amount)
    return int(quantized * 100)


def centavos_to_pesos(centavos: int) -> Decimal:
    if not isinstance(centavos, int):
        raise ValueError("Centavos must be an integer.")
    return (Decimal(centavos) / Decimal(100)).quantize(Decimal("0.01"))
