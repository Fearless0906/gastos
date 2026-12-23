from datetime import date
from decimal import Decimal

from django.test import TestCase

from ledger.budgets import (
    budget_warning,
    budgeted_spending,
    calculate_safe_to_spend,
    compare_with_last_month,
    divide_half_up,
    last_month_budget_copies,
    six_month_trend,
    spent_this_month,
    total_budget,
)
from ledger.models import Budget, Transaction
from ledger.tests.helpers import make_account, make_category, make_transaction, make_user


def make_budget(owner, category, month, amount, **kwargs) -> Budget:
    row = Budget(owner=owner, category=category, month=month, amount=amount, **kwargs)
    row.full_clean()
    row.save()
    return row


class BudgetTotalsTests(TestCase):
    def setUp(self):
        self.owner = make_user()
        self.cash = make_account(self.owner)
        self.bank = make_account(self.owner, name="BPI", type="bank")
        self.food = make_category(self.owner)
        self.rent = make_category(self.owner, name="Rent", icon="home", color="#8A4B2F")

    def test_total_budget_sums_active_rows_for_the_month(self):
        make_budget(self.owner, self.food, date(2026, 12, 1), Decimal("5000.00"))
        make_budget(self.owner, self.rent, date(2026, 12, 1), Decimal("15000.00"))
        deleted = make_budget(self.owner, self.food, date(2026, 11, 1), Decimal("4000.00"))
        deleted.soft_delete()
        self.assertEqual(
            total_budget(list(Budget.objects.all()), date(2026, 12, 23)),
            Decimal("20000.00"),
        )

    def test_spent_this_month_includes_unbudgeted_expenses_and_excludes_transfers(self):
        make_transaction(
            self.owner, account=self.cash, category=self.food, amount=Decimal("150.50")
        )
        make_transaction(
            self.owner,
            account=self.cash,
            category=self.rent,
            amount=Decimal("80.00"),
            date=date(2026, 12, 10),
        )
        make_transaction(
            self.owner,
            type=Transaction.Type.TRANSFER,
            account=self.cash,
            destination_account=self.bank,
            category=None,
            amount=Decimal("300.00"),
        )
        self.assertEqual(
            spent_this_month(list(Transaction.objects.all()), date(2026, 12, 1)),
            Decimal("230.50"),
        )

    def test_budgeted_spending_omits_unbudgeted_categories(self):
        make_budget(self.owner, self.food, date(2026, 12, 1), Decimal("5000.00"))
        make_transaction(
            self.owner, account=self.cash, category=self.food, amount=Decimal("100.00")
        )
        make_transaction(
            self.owner, account=self.cash, category=self.rent, amount=Decimal("250.00")
        )
        rows = list(Transaction.objects.all())
        budgets = list(Budget.objects.all())
        self.assertEqual(budgeted_spending(rows, budgets, date(2026, 12, 1)), Decimal("100.00"))
        self.assertEqual(spent_this_month(rows, date(2026, 12, 1)), Decimal("350.00"))

    def test_safe_to_spend_divides_by_days_left_including_today(self):
        make_budget(self.owner, self.food, date(2026, 12, 1), Decimal("900.00"))
        make_transaction(
            self.owner, account=self.cash, category=self.food, amount=Decimal("90.00")
        )
        result = calculate_safe_to_spend(
            list(Transaction.objects.all()), list(Budget.objects.all()), date(2026, 12, 23)
        )
        self.assertEqual(result.kind, "daily")
        self.assertEqual(result.days_left, 9)
        self.assertEqual(result.budget_left, Decimal("810.00"))
        self.assertEqual(result.daily_amount, Decimal("90.00"))

    def test_safe_to_spend_rounds_half_up_to_the_nearest_centavo(self):
        self.assertEqual(divide_half_up(Decimal("100.00"), 9), Decimal("11.11"))
        self.assertEqual(divide_half_up(Decimal("0.05"), 2), Decimal("0.03"))
        self.assertEqual(divide_half_up(Decimal("0.04"), 9), Decimal("0.00"))
        self.assertEqual(divide_half_up(Decimal("0.05"), 9), Decimal("0.01"))

    def test_last_day_of_month_uses_one_day_left(self):
        make_budget(self.owner, self.food, date(2026, 12, 1), Decimal("100.00"))
        result = calculate_safe_to_spend([], list(Budget.objects.all()), date(2026, 12, 31))
        self.assertEqual(result.kind, "daily")
        self.assertEqual(result.days_left, 1)
        self.assertEqual(result.daily_amount, Decimal("100.00"))

    def test_overspend_shows_amount_instead_of_negative_daily_figure(self):
        make_budget(self.owner, self.food, date(2026, 12, 1), Decimal("100.00"))
        make_transaction(
            self.owner, account=self.cash, category=self.food, amount=Decimal("125.00")
        )
        result = calculate_safe_to_spend(
            list(Transaction.objects.all()), list(Budget.objects.all()), date(2026, 12, 23)
        )
        self.assertEqual(result.kind, "overspent")
        self.assertEqual(result.overspent_amount, Decimal("25.00"))
        self.assertIsNone(result.daily_amount)

    def test_manila_month_boundary_keeps_december_and_january_apart(self):
        make_budget(self.owner, self.food, date(2026, 12, 1), Decimal("500.00"))
        make_budget(self.owner, self.food, date(2027, 1, 1), Decimal("500.00"))
        make_transaction(
            self.owner,
            account=self.cash,
            category=self.food,
            amount=Decimal("100.00"),
            date=date(2026, 12, 31),
        )
        make_transaction(
            self.owner,
            account=self.cash,
            category=self.food,
            amount=Decimal("70.00"),
            date=date(2027, 1, 1),
        )
        rows = list(Transaction.objects.all())
        budgets = list(Budget.objects.all())
        december = calculate_safe_to_spend(rows, budgets, date(2026, 12, 31))
        january = calculate_safe_to_spend(rows, budgets, date(2027, 1, 1))
        self.assertEqual(december.budgeted_spending, Decimal("100.00"))
        self.assertEqual(january.budgeted_spending, Decimal("70.00"))
        self.assertEqual(december.days_left, 1)
        self.assertEqual(january.days_left, 31)

    def test_no_budget_returns_spent_this_month_without_a_daily_figure(self):
        make_transaction(
            self.owner, account=self.cash, category=self.food, amount=Decimal("15.00")
        )
        result = calculate_safe_to_spend(list(Transaction.objects.all()), [], date(2026, 12, 23))
        self.assertEqual(result.kind, "no-budget")
        self.assertEqual(result.spent_this_month, Decimal("15.00"))
        self.assertIsNone(result.daily_amount)

    def test_warnings_fire_at_80_and_100_percent(self):
        self.assertEqual(budget_warning(Decimal("79.99"), Decimal("100.00")), "ok")
        self.assertEqual(budget_warning(Decimal("80.00"), Decimal("100.00")), "near")
        self.assertEqual(budget_warning(Decimal("100.00"), Decimal("100.00")), "over")

    def test_copy_last_month_reads_previous_manila_month(self):
        make_budget(self.owner, self.food, date(2026, 11, 1), Decimal("4000.00"))
        make_budget(self.owner, self.rent, date(2026, 11, 1), Decimal("15000.00"))
        make_budget(self.owner, self.food, date(2026, 12, 1), Decimal("1000.00"))
        copies = last_month_budget_copies(list(Budget.objects.all()), date(2026, 12, 1))
        self.assertEqual(
            sorted((str(category_id), amount) for category_id, amount in copies),
            sorted(
                [
                    (str(self.food.id), Decimal("4000.00")),
                    (str(self.rent.id), Decimal("15000.00")),
                ]
            ),
        )

    def test_reports_use_manila_months_and_omit_transfers(self):
        make_transaction(
            self.owner,
            account=self.cash,
            category=self.food,
            amount=Decimal("10.00"),
            date=date(2026, 7, 15),
        )
        make_transaction(
            self.owner,
            account=self.cash,
            category=self.food,
            amount=Decimal("20.00"),
            date=date(2026, 11, 30),
        )
        make_transaction(
            self.owner,
            account=self.cash,
            category=self.food,
            amount=Decimal("30.00"),
            date=date(2026, 12, 1),
        )
        make_transaction(
            self.owner,
            type=Transaction.Type.TRANSFER,
            account=self.cash,
            destination_account=self.bank,
            category=None,
            amount=Decimal("90.00"),
            date=date(2026, 12, 2),
        )
        rows = list(Transaction.objects.all())
        trend = six_month_trend(rows, date(2026, 12, 23))
        self.assertEqual(
            [(row.month, row.amount) for row in trend],
            [
                (date(2026, 7, 1), Decimal("10.00")),
                (date(2026, 8, 1), Decimal("0.00")),
                (date(2026, 9, 1), Decimal("0.00")),
                (date(2026, 10, 1), Decimal("0.00")),
                (date(2026, 11, 1), Decimal("20.00")),
                (date(2026, 12, 1), Decimal("30.00")),
            ],
        )
        comparison = compare_with_last_month(rows, date(2026, 12, 23))
        self.assertEqual(comparison.current_spent, Decimal("30.00"))
        self.assertEqual(comparison.previous_spent, Decimal("20.00"))
        self.assertEqual(comparison.difference, Decimal("10.00"))
