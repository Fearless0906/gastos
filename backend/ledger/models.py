import uuid
from decimal import Decimal

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.utils import timezone

from ledger.constants import MAX_MONEY
from ledger.money import parse_peso_amount, require_positive_amount


def _money_or_error(field: str, parser, value):  # noqa: ANN001
    try:
        return parser(value)
    except ValueError as exc:
        raise ValidationError({field: str(exc)}) from exc


class UserManager(BaseUserManager):
    def create_user(self, email: str, password: str | None = None, **extra_fields):
        if not email:
            raise ValueError("Email is required.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str | None = None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    is_staff = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS: list[str] = []

    def __str__(self) -> str:
        return self.email


class OwnedModel(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        abstract = True

    def soft_delete(self) -> None:
        now = timezone.now()
        self.deleted_at = now
        self.updated_at = now
        self.save(update_fields=["deleted_at", "updated_at"])

    def restore(self) -> None:
        self.deleted_at = None
        self.updated_at = timezone.now()
        self.save(update_fields=["deleted_at", "updated_at"])


class Account(OwnedModel):
    class Type(models.TextChoices):
        CASH = "cash", "Cash"
        BANK = "bank", "Bank"
        E_WALLET = "e-wallet", "E-wallet"
        CREDIT_CARD = "credit_card", "Credit card"

    name = models.CharField(max_length=120)
    type = models.CharField(max_length=20, choices=Type.choices)
    opening_balance = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    credit_limit = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["owner", "deleted_at"]),
            models.Index(fields=["owner", "type"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=~Q(name=""),
                name="account_name_not_empty",
            ),
            models.CheckConstraint(
                condition=Q(opening_balance__gte=Decimal("-9999999999.99"))
                & Q(opening_balance__lte=MAX_MONEY),
                name="account_opening_balance_range",
            ),
        ]

    def clean(self) -> None:
        self.name = (self.name or "").strip()
        if not self.name:
            raise ValidationError({"name": "Name is required."})
        self.opening_balance = _money_or_error(
            "opening_balance", parse_peso_amount, self.opening_balance
        )
        if self.opening_balance < 0:
            raise ValidationError({"opening_balance": "Opening balance cannot be negative."})
        if self.type == self.Type.CREDIT_CARD:
            if self.credit_limit is None:
                raise ValidationError({"credit_limit": "Credit cards need a credit limit."})
            self.credit_limit = _money_or_error(
                "credit_limit", parse_peso_amount, self.credit_limit
            )
            if self.credit_limit < 0:
                raise ValidationError({"credit_limit": "Credit limit cannot be negative."})
        elif self.credit_limit is not None:
            raise ValidationError({"credit_limit": "Only credit cards have a credit limit."})

    def __str__(self) -> str:
        return self.name


class Category(OwnedModel):
    class Type(models.TextChoices):
        EXPENSE = "expense", "Expense"
        INCOME = "income", "Income"

    name = models.CharField(max_length=80)
    icon = models.CharField(max_length=40)
    color = models.CharField(max_length=16)
    type = models.CharField(max_length=16, choices=Type.choices)

    class Meta:
        indexes = [
            models.Index(fields=["owner", "deleted_at"]),
            models.Index(fields=["owner", "type"]),
        ]
        constraints = [
            models.CheckConstraint(condition=~Q(name=""), name="category_name_not_empty"),
        ]
        verbose_name_plural = "categories"

    def clean(self) -> None:
        self.name = (self.name or "").strip()
        if not self.name:
            raise ValidationError({"name": "Name is required."})
        if not (self.icon or "").strip():
            raise ValidationError({"icon": "Icon is required."})
        if not (self.color or "").strip():
            raise ValidationError({"color": "Color is required."})

    def __str__(self) -> str:
        return self.name


class Transaction(OwnedModel):
    class Type(models.TextChoices):
        EXPENSE = "expense", "Expense"
        INCOME = "income", "Income"
        TRANSFER = "transfer", "Transfer"

    type = models.CharField(max_length=16, choices=Type.choices)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    account = models.ForeignKey(
        Account, on_delete=models.PROTECT, related_name="outgoing_transactions"
    )
    destination_account = models.ForeignKey(
        Account,
        on_delete=models.PROTECT,
        related_name="incoming_transfers",
        null=True,
        blank=True,
    )
    category = models.ForeignKey(
        Category, on_delete=models.PROTECT, null=True, blank=True, related_name="transactions"
    )
    date = models.DateField()
    note = models.TextField(blank=True, default="")

    class Meta:
        indexes = [
            models.Index(fields=["owner", "deleted_at", "date"]),
            models.Index(fields=["owner", "account", "date"]),
            models.Index(fields=["owner", "destination_account", "date"]),
            models.Index(fields=["owner", "category", "date"]),
            models.Index(fields=["owner", "type", "date"]),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="transaction_amount_positive"),
            models.CheckConstraint(
                condition=Q(amount__lte=MAX_MONEY),
                name="transaction_amount_max",
            ),
        ]

    def clean(self) -> None:
        self.amount = _money_or_error("amount", require_positive_amount, self.amount)
        if self.account_id and self.owner_id and self.account.owner_id != self.owner_id:
            raise ValidationError({"account": "Account must belong to the same owner."})
        if self.type == self.Type.TRANSFER:
            if not self.destination_account_id:
                raise ValidationError({"destination_account": "Transfers need a destination."})
            if self.destination_account_id == self.account_id:
                raise ValidationError(
                    {"destination_account": "Destination must differ from the source account."}
                )
            if (
                self.destination_account_id
                and self.owner_id
                and self.destination_account.owner_id != self.owner_id
            ):
                raise ValidationError(
                    {"destination_account": "Destination must belong to the same owner."}
                )
            if self.category_id:
                raise ValidationError({"category": "Transfers do not use a category."})
        else:
            if self.destination_account_id:
                raise ValidationError(
                    {"destination_account": "Only transfers have a destination account."}
                )
            if not self.category_id:
                raise ValidationError({"category": "Expense and income need a category."})
            if self.category.owner_id != self.owner_id:
                raise ValidationError({"category": "Category must belong to the same owner."})
            if self.type == self.Type.EXPENSE and self.category.type != Category.Type.EXPENSE:
                raise ValidationError({"category": "Expense needs an expense category."})
            if self.type == self.Type.INCOME and self.category.type != Category.Type.INCOME:
                raise ValidationError({"category": "Income needs an income category."})

    def __str__(self) -> str:
        return f"{self.type} {self.amount}"


class Budget(OwnedModel):
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="budgets")
    month = models.DateField()
    amount = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        indexes = [
            models.Index(fields=["owner", "deleted_at", "month"]),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="budget_amount_positive"),
            models.UniqueConstraint(
                fields=["owner", "category", "month"],
                condition=Q(deleted_at__isnull=True),
                name="budget_unique_owner_category_month_active",
            ),
        ]

    def clean(self) -> None:
        self.amount = _money_or_error("amount", require_positive_amount, self.amount)
        if self.month.day != 1:
            raise ValidationError({"month": "Budget month must be the first day of the month."})
        if self.category_id and self.owner_id and self.category.owner_id != self.owner_id:
            raise ValidationError({"category": "Category must belong to the same owner."})


class RecurringTransaction(OwnedModel):
    class Frequency(models.TextChoices):
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"
        YEARLY = "yearly", "Yearly"

    amount = models.DecimalField(max_digits=12, decimal_places=2)
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name="recurring")
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="recurring")
    frequency = models.CharField(max_length=16, choices=Frequency.choices)
    next_due_date = models.DateField()
    active = models.BooleanField(default=True)

    class Meta:
        indexes = [
            models.Index(fields=["owner", "deleted_at", "active", "next_due_date"]),
            models.Index(fields=["owner", "account"]),
        ]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="recurring_amount_positive"),
        ]

    def clean(self) -> None:
        self.amount = _money_or_error("amount", require_positive_amount, self.amount)
        if self.account_id and self.owner_id and self.account.owner_id != self.owner_id:
            raise ValidationError({"account": "Account must belong to the same owner."})
        if self.category_id and self.owner_id and self.category.owner_id != self.owner_id:
            raise ValidationError({"category": "Category must belong to the same owner."})
        if self.category_id and self.category.type != Category.Type.EXPENSE:
            raise ValidationError({"category": "Bills need an expense category."})
