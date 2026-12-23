from datetime import date
from decimal import Decimal

from ledger.models import Account, Category, Transaction, User


def make_user(email: str = "owner@example.com") -> User:
    return User.objects.create_user(email=email, password="test-password-123")


def make_account(owner: User, **kwargs) -> Account:
    defaults = {
        "name": "Cash",
        "type": Account.Type.CASH,
        "opening_balance": Decimal("1000.00"),
    }
    defaults.update(kwargs)
    account = Account(owner=owner, **defaults)
    account.full_clean()
    account.save()
    return account


def make_category(owner: User, **kwargs) -> Category:
    defaults = {
        "name": "Food",
        "icon": "restaurant",
        "color": "#C45C26",
        "type": Category.Type.EXPENSE,
    }
    defaults.update(kwargs)
    category = Category(owner=owner, **defaults)
    category.full_clean()
    category.save()
    return category


def make_transaction(owner: User, **kwargs) -> Transaction:
    defaults = {
        "type": Transaction.Type.EXPENSE,
        "amount": Decimal("50.00"),
        "date": date(2026, 12, 23),
        "note": "",
    }
    defaults.update(kwargs)
    row = Transaction(owner=owner, **defaults)
    row.full_clean()
    row.save()
    return row
