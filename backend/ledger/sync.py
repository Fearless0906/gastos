from django.db import transaction
from django.http import Http404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework.exceptions import ValidationError

from ledger.models import Account, Budget, Category, RecurringTransaction, Transaction
from ledger.serializers import (
    AccountSerializer,
    BudgetSerializer,
    CategorySerializer,
    RecurringTransactionSerializer,
    TransactionSerializer,
)

SYNC_COLLECTIONS = (
    ("categories", Category, CategorySerializer),
    ("accounts", Account, AccountSerializer),
    ("transactions", Transaction, TransactionSerializer),
    ("budgets", Budget, BudgetSerializer),
    ("recurring_transactions", RecurringTransaction, RecurringTransactionSerializer),
)


def owned_or_404(model, owner, record_id):
    row = model.objects.filter(pk=record_id, owner=owner).first()
    if row is not None:
        return row
    if model.objects.filter(pk=record_id).exists():
        raise Http404()
    return None


def upsert_owned(model, serializer_class, owner, payload, context):
    if not isinstance(payload, dict):
        raise ValidationError("Each record must be an object.")
    record_id = payload.get("id")
    if not record_id:
        raise ValidationError({"id": "UUID is required."})
    instance = owned_or_404(model, owner, record_id)
    serializer = serializer_class(
        instance,
        data=payload,
        partial=instance is not None,
        context=context,
    )
    serializer.is_valid(raise_exception=True)
    deleted_at = serializer.validated_data.get("deleted_at", getattr(instance, "deleted_at", None))
    if instance is None:
        saved = serializer.save(id=record_id, owner=owner)
    else:
        saved = serializer.save()
    if "deleted_at" in payload:
        saved.deleted_at = deleted_at
        saved.updated_at = timezone.now()
        saved.save(update_fields=["deleted_at", "updated_at"])
    return saved


def pull_changes(owner, since=None):
    payload = {"synced_at": timezone.now().isoformat()}
    since_dt = parse_datetime(since) if since else None
    if since and since_dt is None:
        raise ValidationError({"since": "Use an ISO-8601 timestamp."})
    for name, model, serializer_class in SYNC_COLLECTIONS:
        queryset = model.objects.filter(owner=owner)
        if since_dt is not None:
            queryset = queryset.filter(updated_at__gt=since_dt)
        payload[name] = serializer_class(queryset, many=True).data
    return payload


def push_changes(owner, payload, context):
    if not isinstance(payload, dict):
        raise ValidationError("Sync payload must be an object.")
    saved = {}
    with transaction.atomic():
        for name, model, serializer_class in SYNC_COLLECTIONS:
            rows = payload.get(name, [])
            if rows is None:
                rows = []
            if not isinstance(rows, list):
                raise ValidationError({name: "Expected a list of records."})
            saved[name] = [
                serializer_class(
                    upsert_owned(model, serializer_class, owner, row, context),
                    context=context,
                ).data
                for row in rows
            ]
    saved["synced_at"] = timezone.now().isoformat()
    return saved
