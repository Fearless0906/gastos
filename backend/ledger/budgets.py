from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from uuid import UUID

from ledger.balances import counts_as_spending
from ledger.manila import (
    date_in_month,
    days_left_including_today,
    month_start,
    previous_month,
    shift_month,
)
from ledger.models import Budget, Category, Transaction

HOME_TOP_CATEGORY_LIMIT = 5
HOME_RECENT_TRANSACTION_LIMIT = 10
REPORT_TREND_MONTHS = 6


@dataclass(frozen=True)
class CategorySpend:
    category_id: str
    name: str
    amount: Decimal


@dataclass(frozen=True)
class SafeToSpend:
    kind: str
    spent_this_month: Decimal
    total_budget: Decimal = Decimal("0.00")
    budgeted_spending: Decimal = Decimal("0.00")
    budget_left: Decimal = Decimal("0.00")
    days_left: int = 0
    daily_amount: Decimal | None = None
    overspent_amount: Decimal | None = None


@dataclass(frozen=True)
class MonthSpend:
    month: date
    amount: Decimal


@dataclass(frozen=True)
class MonthComparison:
    current_month: date
    previous_month: date
    current_spent: Decimal
    previous_spent: Decimal
    difference: Decimal


def _active_budgets(budgets: list[Budget], month: date) -> list[Budget]:
    start = month_start(month)
    return [row for row in budgets if row.deleted_at is None and row.month == start]


def _expenses_in_month(transactions: list[Transaction], month: date) -> list[Transaction]:
    return [
        row
        for row in transactions
        if counts_as_spending(row) and date_in_month(row.date, month)
    ]


def spent_this_month(transactions: list[Transaction], month: date) -> Decimal:
    total = Decimal("0.00")
    for row in _expenses_in_month(transactions, month):
        total += row.amount
    return total


def total_budget(budgets: list[Budget], month: date) -> Decimal:
    total = Decimal("0.00")
    for row in _active_budgets(budgets, month):
        total += row.amount
    return total


def budgeted_spending(
    transactions: list[Transaction], budgets: list[Budget], month: date
) -> Decimal:
    budgeted = {row.category_id for row in _active_budgets(budgets, month)}
    total = Decimal("0.00")
    for row in _expenses_in_month(transactions, month):
        if row.category_id in budgeted:
            total += row.amount
    return total


def category_spending(
    transactions: list[Transaction], month: date, category_id: UUID
) -> Decimal:
    total = Decimal("0.00")
    for row in _expenses_in_month(transactions, month):
        if row.category_id == category_id:
            total += row.amount
    return total


def budget_warning(spent: Decimal, budget_amount: Decimal) -> str:
    if budget_amount <= 0:
        raise ValueError("Budget amount must be greater than zero.")
    if spent >= budget_amount:
        return "over"
    if spent * 5 >= budget_amount * 4:
        return "near"
    return "ok"


def divide_half_up(numerator: Decimal, denominator: int) -> Decimal:
    if denominator <= 0:
        raise ValueError("Days left must be a positive whole number.")
    if numerator < 0:
        raise ValueError("Safe to spend uses a non-negative remaining budget.")
    return (numerator / Decimal(denominator)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def calculate_safe_to_spend(
    transactions: list[Transaction], budgets: list[Budget], today: date
) -> SafeToSpend:
    month = month_start(today)
    spent = spent_this_month(transactions, month)
    budget_total = total_budget(budgets, month)
    days_left = days_left_including_today(today)

    if budget_total == 0:
        return SafeToSpend(kind="no-budget", spent_this_month=spent)

    budgeted = budgeted_spending(transactions, budgets, month)
    budget_left = budget_total - budgeted
    if budget_left < 0:
        return SafeToSpend(
            kind="overspent",
            spent_this_month=spent,
            total_budget=budget_total,
            budgeted_spending=budgeted,
            budget_left=budget_left,
            days_left=days_left,
            overspent_amount=-budget_left,
        )

    return SafeToSpend(
        kind="daily",
        spent_this_month=spent,
        total_budget=budget_total,
        budgeted_spending=budgeted,
        budget_left=budget_left,
        days_left=days_left,
        daily_amount=divide_half_up(budget_left, days_left),
    )


def spending_by_category(
    transactions: list[Transaction], categories: list[Category], month: date
) -> list[CategorySpend]:
    names = {category.id: category.name for category in categories}
    totals: dict[UUID, Decimal] = {}
    for row in _expenses_in_month(transactions, month):
        if row.category_id is None:
            continue
        totals[row.category_id] = totals.get(row.category_id, Decimal("0.00")) + row.amount
    rows = [
        CategorySpend(
            category_id=str(category_id),
            name=names.get(category_id, "Category"),
            amount=amount,
        )
        for category_id, amount in totals.items()
    ]
    rows.sort(key=lambda row: (-row.amount, row.name))
    return rows


def top_categories(
    transactions: list[Transaction],
    categories: list[Category],
    month: date,
    limit: int = HOME_TOP_CATEGORY_LIMIT,
) -> list[CategorySpend]:
    return spending_by_category(transactions, categories, month)[:limit]


def last_month_budget_copies(
    budgets: list[Budget], current_month: date
) -> list[tuple[UUID, Decimal]]:
    last_month = previous_month(current_month)
    return [(row.category_id, row.amount) for row in _active_budgets(budgets, last_month)]


def six_month_trend(transactions: list[Transaction], month: date) -> list[MonthSpend]:
    current = month_start(month)
    rows: list[MonthSpend] = []
    for offset in range(REPORT_TREND_MONTHS - 1, -1, -1):
        trend_month = shift_month(current, -offset)
        rows.append(
            MonthSpend(
                month=trend_month,
                amount=spent_this_month(transactions, trend_month),
            )
        )
    return rows


def compare_with_last_month(transactions: list[Transaction], month: date) -> MonthComparison:
    current = month_start(month)
    previous = previous_month(current)
    current_spent = spent_this_month(transactions, current)
    previous_spent = spent_this_month(transactions, previous)
    return MonthComparison(
        current_month=current,
        previous_month=previous,
        current_spent=current_spent,
        previous_spent=previous_spent,
        difference=current_spent - previous_spent,
    )
