from copy import copy

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from ledger.fields import DecimalStringField
from ledger.models import Account, Budget, Category, RecurringTransaction, Transaction, User


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value: str) -> str:
        email = User.objects.normalize_email(value)
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_password(self, value: str) -> str:
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
        )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email")
        read_only_fields = fields


class OwnedSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)
    created_at = serializers.DateTimeField(read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)
    deleted_at = serializers.DateTimeField(required=False, allow_null=True)

    def validate(self, attrs):
        instance = self.instance
        model = self.Meta.model
        if instance is not None:
            candidate = copy(instance)
        else:
            candidate = model()
            request = self.context.get("request")
            if request is not None and request.user.is_authenticated:
                candidate.owner = request.user
        for field, value in attrs.items():
            setattr(candidate, field, value)
        try:
            candidate.full_clean()
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.message_dict) from exc
        return attrs


class AccountSerializer(OwnedSerializer):
    opening_balance = DecimalStringField(required=False)
    credit_limit = DecimalStringField(required=False, allow_null=True)

    class Meta:
        model = Account
        fields = (
            "id",
            "name",
            "type",
            "opening_balance",
            "credit_limit",
            "created_at",
            "updated_at",
            "deleted_at",
        )


class CategorySerializer(OwnedSerializer):
    class Meta:
        model = Category
        fields = (
            "id",
            "name",
            "icon",
            "color",
            "type",
            "created_at",
            "updated_at",
            "deleted_at",
        )


class TransactionSerializer(OwnedSerializer):
    amount = DecimalStringField()
    account = serializers.PrimaryKeyRelatedField(queryset=Account.objects.all())
    destination_account = serializers.PrimaryKeyRelatedField(
        queryset=Account.objects.all(),
        allow_null=True,
        required=False,
    )
    category = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(),
        allow_null=True,
        required=False,
    )

    class Meta:
        model = Transaction
        fields = (
            "id",
            "type",
            "amount",
            "account",
            "destination_account",
            "category",
            "date",
            "note",
            "created_at",
            "updated_at",
            "deleted_at",
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request is not None and request.user.is_authenticated:
            owner = request.user
            self.fields["account"].queryset = Account.objects.filter(owner=owner)
            self.fields["destination_account"].queryset = Account.objects.filter(owner=owner)
            self.fields["category"].queryset = Category.objects.filter(owner=owner)


class BudgetSerializer(OwnedSerializer):
    amount = DecimalStringField()
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all())

    class Meta:
        model = Budget
        fields = (
            "id",
            "category",
            "month",
            "amount",
            "created_at",
            "updated_at",
            "deleted_at",
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request is not None and request.user.is_authenticated:
            self.fields["category"].queryset = Category.objects.filter(owner=request.user)


class RecurringTransactionSerializer(OwnedSerializer):
    amount = DecimalStringField()
    account = serializers.PrimaryKeyRelatedField(queryset=Account.objects.all())
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all())

    class Meta:
        model = RecurringTransaction
        fields = (
            "id",
            "amount",
            "account",
            "category",
            "frequency",
            "next_due_date",
            "active",
            "created_at",
            "updated_at",
            "deleted_at",
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if request is not None and request.user.is_authenticated:
            owner = request.user
            self.fields["account"].queryset = Account.objects.filter(owner=owner)
            self.fields["category"].queryset = Category.objects.filter(owner=owner)
