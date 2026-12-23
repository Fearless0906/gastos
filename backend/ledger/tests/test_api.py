import uuid
from datetime import date
from decimal import Decimal

from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from ledger.models import Account, Category, RecurringTransaction, Transaction
from ledger.tests.helpers import make_account, make_category, make_transaction, make_user


def auth_client(user) -> APIClient:
    client = APIClient()
    token = RefreshToken.for_user(user)
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token.access_token}")
    return client


class AuthApiTests(TestCase):
    def test_register_and_login_with_email(self):
        client = APIClient()
        register = client.post(
            "/api/auth/register/",
            {"email": "jason@example.com", "password": "Safe-password-123"},
            format="json",
        )
        self.assertEqual(register.status_code, 201)
        self.assertIn("access", register.data)
        self.assertIn("refresh", register.data)
        self.assertEqual(register.data["user"]["email"], "jason@example.com")

        login = client.post(
            "/api/auth/login/",
            {"email": "jason@example.com", "password": "Safe-password-123"},
            format="json",
        )
        self.assertEqual(login.status_code, 200)
        self.assertIn("access", login.data)

        me = APIClient()
        me.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        profile = me.get("/api/auth/me/")
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.data["email"], "jason@example.com")

    def test_login_rejects_wrong_password(self):
        make_user("owner@example.com")
        client = APIClient()
        response = client.post(
            "/api/auth/login/",
            {"email": "owner@example.com", "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(response.status_code, 401)


class OwnerScopedApiTests(TestCase):
    def setUp(self):
        self.owner = make_user("owner@example.com")
        self.other = make_user("other@example.com")
        self.owner_client = auth_client(self.owner)
        self.other_client = auth_client(self.other)
        self.account = make_account(self.owner, name="Wallet")
        self.category = make_category(self.owner)
        self.transaction = make_transaction(
            self.owner,
            account=self.account,
            category=self.category,
            amount=Decimal("25.50"),
        )

    def test_amounts_are_decimal_strings(self):
        response = self.owner_client.get(f"/api/transactions/{self.transaction.id}/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["amount"], "25.50")
        self.assertIsInstance(response.data["amount"], str)

    def test_json_float_amount_is_rejected(self):
        response = self.owner_client.post(
            "/api/transactions/",
            {
                "id": str(uuid.uuid4()),
                "type": "expense",
                "amount": 10.5,
                "account": str(self.account.id),
                "category": str(self.category.id),
                "date": "2026-12-23",
                "note": "",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_other_user_uuid_does_not_return_the_row(self):
        detail = self.other_client.get(f"/api/accounts/{self.account.id}/")
        self.assertEqual(detail.status_code, 404)
        self.assertNotIn("Wallet", str(detail.data))

        update = self.other_client.put(
            f"/api/accounts/{self.account.id}/",
            {
                "name": "Stolen",
                "type": "cash",
                "opening_balance": "1.00",
                "credit_limit": None,
            },
            format="json",
        )
        self.assertEqual(update.status_code, 404)
        self.account.refresh_from_db()
        self.assertEqual(self.account.name, "Wallet")

        delete = self.other_client.delete(f"/api/transactions/{self.transaction.id}/")
        self.assertEqual(delete.status_code, 404)
        self.transaction.refresh_from_db()
        self.assertIsNone(self.transaction.deleted_at)

        listing = self.other_client.get("/api/accounts/")
        self.assertEqual(listing.status_code, 200)
        ids = [row["id"] for row in listing.data]
        self.assertNotIn(str(self.account.id), ids)

    def test_unauthenticated_requests_are_rejected(self):
        client = APIClient()
        response = client.get("/api/accounts/")
        self.assertEqual(response.status_code, 401)


class SyncApiTests(TestCase):
    def setUp(self):
        self.owner = make_user("owner@example.com")
        self.other = make_user("other@example.com")
        self.client = auth_client(self.owner)
        self.other_client = auth_client(self.other)

    def _account_payload(self, record_id: str, name: str = "Cash") -> dict:
        return {
            "id": record_id,
            "name": name,
            "type": "cash",
            "opening_balance": "100.00",
            "credit_limit": None,
            "deleted_at": None,
        }

    def test_repeated_sync_does_not_duplicate_uuid(self):
        record_id = str(uuid.uuid4())
        payload = {"accounts": [self._account_payload(record_id)]}
        first = self.client.post("/api/sync/", payload, format="json")
        second = self.client.post("/api/sync/", payload, format="json")
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(Account.objects.filter(owner=self.owner, id=record_id).count(), 1)
        self.assertEqual(Account.objects.filter(owner=self.owner).count(), 1)

        pull = self.client.get("/api/sync/")
        self.assertEqual(pull.status_code, 200)
        self.assertEqual(len(pull.data["accounts"]), 1)
        self.assertEqual(pull.data["accounts"][0]["id"], record_id)
        self.assertEqual(pull.data["accounts"][0]["opening_balance"], "100.00")

    def test_sync_upsert_updates_the_same_row(self):
        record_id = str(uuid.uuid4())
        self.client.post(
            "/api/sync/",
            {"accounts": [self._account_payload(record_id, "Cash")]},
            format="json",
        )
        self.client.post(
            "/api/sync/",
            {"accounts": [self._account_payload(record_id, "Petty cash")]},
            format="json",
        )
        account = Account.objects.get(id=record_id)
        self.assertEqual(account.name, "Petty cash")
        self.assertEqual(Account.objects.filter(owner=self.owner).count(), 1)

    def test_sync_applies_soft_delete(self):
        record_id = str(uuid.uuid4())
        self.client.post(
            "/api/sync/",
            {"accounts": [self._account_payload(record_id)]},
            format="json",
        )
        deleted = self._account_payload(record_id)
        deleted["deleted_at"] = "2026-12-23T04:00:00+00:00"
        response = self.client.post("/api/sync/", {"accounts": [deleted]}, format="json")
        self.assertEqual(response.status_code, 200)
        account = Account.objects.get(id=record_id)
        self.assertIsNotNone(account.deleted_at)
        pull = self.client.get("/api/sync/")
        self.assertIsNotNone(pull.data["accounts"][0]["deleted_at"])

    def test_last_write_received_by_the_server_wins(self):
        record_id = str(uuid.uuid4())
        self.client.post(
            "/api/sync/",
            {"accounts": [self._account_payload(record_id, "First")]},
            format="json",
        )
        self.client.post(
            "/api/sync/",
            {"accounts": [self._account_payload(record_id, "Second")]},
            format="json",
        )
        self.assertEqual(Account.objects.get(id=record_id).name, "Second")

    def test_sync_cannot_write_another_users_uuid(self):
        foreign = make_account(self.other, name="Other cash")
        response = self.client.post(
            "/api/sync/",
            {"accounts": [self._account_payload(str(foreign.id), "Hijack")]},
            format="json",
        )
        self.assertEqual(response.status_code, 404)
        foreign.refresh_from_db()
        self.assertEqual(foreign.name, "Other cash")
        self.assertEqual(foreign.owner_id, self.other.id)

        pull = self.client.get("/api/sync/")
        ids = [row["id"] for row in pull.data["accounts"]]
        self.assertNotIn(str(foreign.id), ids)

    def test_sync_round_trip_keeps_transaction_amount_as_string(self):
        account_id = str(uuid.uuid4())
        category_id = str(uuid.uuid4())
        transaction_id = str(uuid.uuid4())
        response = self.client.post(
            "/api/sync/",
            {
                "accounts": [self._account_payload(account_id)],
                "categories": [
                    {
                        "id": category_id,
                        "name": "Food",
                        "icon": "restaurant",
                        "color": "#C45C26",
                        "type": "expense",
                        "deleted_at": None,
                    }
                ],
                "transactions": [
                    {
                        "id": transaction_id,
                        "type": "expense",
                        "amount": "150.50",
                        "account": account_id,
                        "destination_account": None,
                        "category": category_id,
                        "date": str(date(2026, 12, 23)),
                        "note": "Lunch",
                        "deleted_at": None,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["transactions"][0]["amount"], "150.50")
        self.assertEqual(Transaction.objects.filter(owner=self.owner).count(), 1)
        self.assertEqual(Category.objects.filter(owner=self.owner).count(), 1)

        again = self.client.post(
            "/api/sync/",
            {
                "accounts": [self._account_payload(account_id)],
                "categories": [
                    {
                        "id": category_id,
                        "name": "Food",
                        "icon": "restaurant",
                        "color": "#C45C26",
                        "type": "expense",
                        "deleted_at": None,
                    }
                ],
                "transactions": [
                    {
                        "id": transaction_id,
                        "type": "expense",
                        "amount": "150.50",
                        "account": account_id,
                        "destination_account": None,
                        "category": category_id,
                        "date": str(date(2026, 12, 23)),
                        "note": "Lunch",
                        "deleted_at": None,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(again.status_code, 200)
        self.assertEqual(Transaction.objects.filter(owner=self.owner).count(), 1)

    def _recurring_payload(self, record_id: str, account_id: str, category_id: str) -> dict:
        return {
            "id": record_id,
            "amount": "899.00",
            "account": account_id,
            "category": category_id,
            "frequency": "monthly",
            "next_due_date": "2026-12-28",
            "active": True,
            "deleted_at": None,
        }

    def test_repeated_sync_does_not_duplicate_recurring_uuid(self):
        account_id = str(uuid.uuid4())
        category_id = str(uuid.uuid4())
        recurring_id = str(uuid.uuid4())
        payload = {
            "accounts": [self._account_payload(account_id)],
            "categories": [
                {
                    "id": category_id,
                    "name": "Bills",
                    "icon": "receipt",
                    "color": "#6B4C9A",
                    "type": "expense",
                    "deleted_at": None,
                }
            ],
            "recurring_transactions": [
                self._recurring_payload(recurring_id, account_id, category_id)
            ],
        }
        first = self.client.post("/api/sync/", payload, format="json")
        second = self.client.post("/api/sync/", payload, format="json")
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(
            RecurringTransaction.objects.filter(owner=self.owner, id=recurring_id).count(),
            1,
        )
        self.assertEqual(RecurringTransaction.objects.filter(owner=self.owner).count(), 1)
        self.assertEqual(first.data["recurring_transactions"][0]["amount"], "899.00")

        pull = self.client.get("/api/sync/")
        self.assertEqual(len(pull.data["recurring_transactions"]), 1)
        self.assertEqual(pull.data["recurring_transactions"][0]["id"], recurring_id)

    def test_sync_applies_recurring_soft_delete(self):
        account_id = str(uuid.uuid4())
        category_id = str(uuid.uuid4())
        recurring_id = str(uuid.uuid4())
        self.client.post(
            "/api/sync/",
            {
                "accounts": [self._account_payload(account_id)],
                "categories": [
                    {
                        "id": category_id,
                        "name": "Bills",
                        "icon": "receipt",
                        "color": "#6B4C9A",
                        "type": "expense",
                        "deleted_at": None,
                    }
                ],
                "recurring_transactions": [
                    self._recurring_payload(recurring_id, account_id, category_id)
                ],
            },
            format="json",
        )
        deleted = self._recurring_payload(recurring_id, account_id, category_id)
        deleted["deleted_at"] = "2026-12-23T04:00:00+00:00"
        response = self.client.post(
            "/api/sync/",
            {"recurring_transactions": [deleted]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        bill = RecurringTransaction.objects.get(id=recurring_id)
        self.assertIsNotNone(bill.deleted_at)

    def test_other_user_cannot_read_recurring_uuid(self):
        account_id = str(uuid.uuid4())
        category_id = str(uuid.uuid4())
        recurring_id = str(uuid.uuid4())
        self.client.post(
            "/api/sync/",
            {
                "accounts": [self._account_payload(account_id)],
                "categories": [
                    {
                        "id": category_id,
                        "name": "Bills",
                        "icon": "receipt",
                        "color": "#6B4C9A",
                        "type": "expense",
                        "deleted_at": None,
                    }
                ],
                "recurring_transactions": [
                    self._recurring_payload(recurring_id, account_id, category_id)
                ],
            },
            format="json",
        )
        detail = self.other_client.get(f"/api/recurring-transactions/{recurring_id}/")
        self.assertEqual(detail.status_code, 404)
        listing = self.other_client.get("/api/recurring-transactions/")
        ids = [row["id"] for row in listing.data]
        self.assertNotIn(recurring_id, ids)
