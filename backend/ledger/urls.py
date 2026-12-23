from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from ledger.views import (
    AccountViewSet,
    BudgetViewSet,
    CategoryViewSet,
    LoginView,
    MeView,
    RecurringTransactionViewSet,
    RegisterView,
    SyncView,
    TransactionViewSet,
)

router = DefaultRouter()
router.register("accounts", AccountViewSet, basename="account")
router.register("categories", CategoryViewSet, basename="category")
router.register("transactions", TransactionViewSet, basename="transaction")
router.register("budgets", BudgetViewSet, basename="budget")
router.register("recurring-transactions", RecurringTransactionViewSet, basename="recurring")

urlpatterns = [
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    path("sync/", SyncView.as_view(), name="sync"),
    path("", include(router.urls)),
]
