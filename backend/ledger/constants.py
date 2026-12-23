from decimal import Decimal

MAX_MONEY = Decimal("9999999999.99")
MIN_POSITIVE_MONEY = Decimal("0.01")

ACCOUNT_TYPES = ("cash", "bank", "e-wallet", "credit_card")
CATEGORY_TYPES = ("expense", "income")
TRANSACTION_TYPES = ("expense", "income", "transfer")
RECURRING_FREQUENCIES = ("weekly", "monthly", "yearly")

STARTER_EXPENSE_CATEGORIES = (
    ("Food", "restaurant", "#C45C26"),
    ("Groceries", "cart", "#2F6F4E"),
    ("Transport", "bus", "#2B5F8A"),
    ("Bills", "receipt", "#6B4C9A"),
    ("Load/Internet", "phone", "#1F7A8C"),
    ("Rent", "home", "#8A4B2F"),
    ("Health", "medkit", "#B23A48"),
    ("Family", "people", "#3D6B4F"),
    ("Shopping", "bag", "#A15C38"),
    ("Savings", "wallet", "#3F6B4A"),
    ("Other", "ellipse", "#5C6570"),
)
