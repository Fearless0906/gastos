from datetime import date
from decimal import Decimal

from django.test import TestCase

from ledger.balances import calculate_account_balance, counts_as_income, counts_as_spending
from ledger.models import Account, Transaction
from ledger.tests.helpers import make_account, make_category, make_transaction, make_user


class BalanceTests(TestCase):
    def setUp(self):
        self.owner = make_user()
        self.cash = make_account(self.owner, name="Wallet", opening_balance=Decimal("1000.00"))
        self.bank = make_account(
            self.owner,
            name="BPI",
            type=Account.Type.BANK,
            opening_balance=Decimal("5000.00"),
        )
        self.card = make_account(
            self.owner,
            name="Visa",
            type=Account.Type.CREDIT_CARD,
            opening_balance=Decimal("200.00"),
            credit_limit=Decimal("10000.00"),
        )
        self.food = make_category(self.owner)
        self.salary = make_category(
            self.owner, name="Salary", icon="cash", color="#2F6F4E", type="income"
        )

    def test_cash_balance_starts_from_opening_and_applies_transactions(self):
        make_transaction(
            self.owner,
            account=self.cash,
            category=self.food,
            amount=Decimal("150.50"),
        )
        make_transaction(
            self.owner,
            type=Transaction.Type.INCOME,
            account=self.cash,
            category=self.salary,
            amount=Decimal("200.00"),
        )
        result = calculate_account_balance(self.cash, list(Transaction.objects.all()))
        self.assertEqual(result.amount, Decimal("1049.50"))

    def test_transfer_moves_money_and_is_not_income_or_expense(self):
        transfer = make_transaction(
            self.owner,
            type=Transaction.Type.TRANSFER,
            account=self.cash,
            destination_account=self.bank,
            category=None,
            amount=Decimal("300.00"),
        )
        cash = calculate_account_balance(self.cash, [transfer])
        bank = calculate_account_balance(self.bank, [transfer])
        self.assertEqual(cash.amount, Decimal("700.00"))
        self.assertEqual(bank.amount, Decimal("5300.00"))
        self.assertFalse(counts_as_spending(transfer))
        self.assertFalse(counts_as_income(transfer))

    def test_credit_card_purchase_increases_amount_owed_on_purchase_date(self):
        purchase = make_transaction(
            self.owner,
            account=self.card,
            category=self.food,
            amount=Decimal("80.00"),
            date=date(2026, 12, 20),
        )
        result = calculate_account_balance(self.card, [purchase])
        self.assertEqual(result.amount, Decimal("280.00"))
        self.assertEqual(result.available_credit, Decimal("9720.00"))
        self.assertTrue(counts_as_spending(purchase))
        self.assertEqual(purchase.date, date(2026, 12, 20))

    def test_credit_card_payment_is_a_transfer_and_reduces_amount_owed(self):
        payment = make_transaction(
            self.owner,
            type=Transaction.Type.TRANSFER,
            account=self.bank,
            destination_account=self.card,
            category=None,
            amount=Decimal("50.00"),
        )
        card = calculate_account_balance(self.card, [payment])
        bank = calculate_account_balance(self.bank, [payment])
        self.assertEqual(card.amount, Decimal("150.00"))
        self.assertEqual(bank.amount, Decimal("4950.00"))
        self.assertFalse(counts_as_spending(payment))

    def test_soft_deleted_transactions_are_ignored(self):
        expense = make_transaction(
            self.owner,
            account=self.cash,
            category=self.food,
            amount=Decimal("100.00"),
        )
        expense.soft_delete()
        result = calculate_account_balance(self.cash, [expense])
        self.assertEqual(result.amount, Decimal("1000.00"))

    def test_purchase_may_exceed_credit_limit(self):
        purchase = make_transaction(
            self.owner,
            account=self.card,
            category=self.food,
            amount=Decimal("9900.00"),
        )
        result = calculate_account_balance(self.card, [purchase])
        self.assertEqual(result.amount, Decimal("10100.00"))
        self.assertEqual(result.available_credit, Decimal("-100.00"))
