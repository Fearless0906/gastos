from dataclasses import dataclass
from decimal import Decimal

from ledger.models import Account, Transaction


@dataclass(frozen=True)
class AccountBalance:
    account_id: str
    kind: str
    opening_balance: Decimal
    amount: Decimal
    credit_limit: Decimal | None = None
    available_credit: Decimal | None = None


def _active(transactions: list[Transaction]) -> list[Transaction]:
    return [row for row in transactions if row.deleted_at is None]


def calculate_account_balance(account: Account, transactions: list[Transaction]) -> AccountBalance:
    """Derive the shown balance from opening balance and later transactions."""
    rows = _active(transactions)
    income_in = Decimal("0.00")
    expenses_out = Decimal("0.00")
    transfers_in = Decimal("0.00")
    transfers_out = Decimal("0.00")

    for row in rows:
        if row.type == Transaction.Type.INCOME and row.account_id == account.id:
            income_in += row.amount
        elif row.type == Transaction.Type.EXPENSE and row.account_id == account.id:
            expenses_out += row.amount
        elif row.type == Transaction.Type.TRANSFER:
            if row.destination_account_id == account.id:
                transfers_in += row.amount
            if row.account_id == account.id:
                transfers_out += row.amount

    if account.type == Account.Type.CREDIT_CARD:
        amount_owed = (
            account.opening_balance + expenses_out + transfers_out - transfers_in - income_in
        )
        available = None
        if account.credit_limit is not None:
            available = account.credit_limit - amount_owed
        return AccountBalance(
            account_id=str(account.id),
            kind="credit_card",
            opening_balance=account.opening_balance,
            amount=amount_owed,
            credit_limit=account.credit_limit,
            available_credit=available,
        )

    balance = account.opening_balance + income_in + transfers_in - expenses_out - transfers_out
    return AccountBalance(
        account_id=str(account.id),
        kind=account.type,
        opening_balance=account.opening_balance,
        amount=balance,
    )


def counts_as_spending(transaction: Transaction) -> bool:
    return transaction.deleted_at is None and transaction.type == Transaction.Type.EXPENSE


def counts_as_income(transaction: Transaction) -> bool:
    return transaction.deleted_at is None and transaction.type == Transaction.Type.INCOME
