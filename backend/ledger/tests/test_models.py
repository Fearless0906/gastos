from datetime import date
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.test import TestCase

from ledger.models import Account, Budget, RecurringTransaction, Transaction
from ledger.money import pesos_to_centavos, require_positive_amount
from ledger.tests.helpers import make_account, make_category, make_transaction, make_user


class ModelRuleTests(TestCase):
    def setUp(self):
        self.owner = make_user()
        self.cash = make_account(self.owner)
        self.food = make_category(self.owner)

    def test_amount_must_be_greater_than_zero(self):
        with self.assertRaises(ValueError):
            require_positive_amount("0.00")
        with self.assertRaises(ValueError):
            require_positive_amount("-1.00")

    def test_rejects_more_than_two_decimal_places(self):
        with self.assertRaises(ValueError):
            require_positive_amount("1.234")

    def test_peso_to_centavo_conversion_is_exact(self):
        self.assertEqual(pesos_to_centavos(Decimal("150.50")), 15050)

    def test_transfer_requires_destination_and_empty_category(self):
        row = Transaction(
            owner=self.owner,
            type=Transaction.Type.TRANSFER,
            amount=Decimal("10.00"),
            account=self.cash,
            date=date(2026, 12, 23),
        )
        with self.assertRaises(ValidationError):
            row.full_clean()

    def test_expense_requires_category(self):
        row = Transaction(
            owner=self.owner,
            type=Transaction.Type.EXPENSE,
            amount=Decimal("10.00"),
            account=self.cash,
            date=date(2026, 12, 23),
        )
        with self.assertRaises(ValidationError):
            row.full_clean()

    def test_soft_delete_keeps_the_row(self):
        row = make_transaction(self.owner, account=self.cash, category=self.food)
        row.soft_delete()
        stored = Transaction.objects.get(pk=row.pk)
        self.assertIsNotNone(stored.deleted_at)
        stored.restore()
        stored.refresh_from_db()
        self.assertIsNone(stored.deleted_at)

    def test_budget_month_must_be_first_of_month(self):
        budget = Budget(
            owner=self.owner,
            category=self.food,
            month=date(2026, 12, 2),
            amount=Decimal("1000.00"),
        )
        with self.assertRaises(ValidationError):
            budget.full_clean()

    def test_credit_card_requires_limit(self):
        card = Account(
            owner=self.owner,
            name="Card",
            type=Account.Type.CREDIT_CARD,
            opening_balance=Decimal("0.00"),
        )
        with self.assertRaises(ValidationError):
            card.full_clean()

    def test_recurring_amount_must_be_positive(self):
        bill = RecurringTransaction(
            owner=self.owner,
            amount=Decimal("0.00"),
            account=self.cash,
            category=self.food,
            frequency=RecurringTransaction.Frequency.MONTHLY,
            next_due_date=date(2026, 12, 28),
        )
        with self.assertRaises(ValidationError):
            bill.full_clean()

    def test_recurring_bill_requires_expense_category(self):
        income = make_category(self.owner, name="Salary", type="income")
        bill = RecurringTransaction(
            owner=self.owner,
            amount=Decimal("1500.00"),
            account=self.cash,
            category=income,
            frequency=RecurringTransaction.Frequency.MONTHLY,
            next_due_date=date(2026, 12, 28),
        )
        with self.assertRaises(ValidationError):
            bill.full_clean()

    def test_other_owner_cannot_use_this_account(self):
        other = make_user("other@example.com")
        row = Transaction(
            owner=other,
            type=Transaction.Type.EXPENSE,
            amount=Decimal("10.00"),
            account=self.cash,
            category=self.food,
            date=date(2026, 12, 23),
        )
        with self.assertRaises(ValidationError):
            row.full_clean()
