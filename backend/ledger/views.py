from django.contrib.auth import authenticate
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from ledger.models import Account, Budget, Category, RecurringTransaction, Transaction
from ledger.serializers import (
    AccountSerializer,
    BudgetSerializer,
    CategorySerializer,
    LoginSerializer,
    RecurringTransactionSerializer,
    RegisterSerializer,
    TransactionSerializer,
    UserSerializer,
)
from ledger.sync import owned_or_404, pull_changes, push_changes, upsert_owned


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {
        "user": UserSerializer(user).data,
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


class RegisterView(APIView):
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(tokens_for(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request,
            username=serializer.validated_data["email"],
            password=serializer.validated_data["password"],
        )
        if user is None:
            return Response(
                {"detail": "Email or password is incorrect."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        return Response(tokens_for(user))


class MeView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class SyncView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        since = request.query_params.get("since")
        return Response(pull_changes(request.user, since))

    def post(self, request):
        return Response(push_changes(request.user, request.data, {"request": request}))


class OwnedViewSet(viewsets.ModelViewSet):
    permission_classes = (IsAuthenticated,)
    lookup_field = "pk"
    http_method_names = ["get", "post", "put", "patch", "delete", "head", "options"]

    def get_queryset(self):
        queryset = self.queryset.filter(owner=self.request.user)
        include_deleted = self.request.query_params.get("include_deleted") == "1"
        if not include_deleted and self.action in {"list"}:
            queryset = queryset.filter(deleted_at__isnull=True)
        return queryset

    def get_object(self):
        lookup = self.kwargs.get(self.lookup_field)
        instance = owned_or_404(self.queryset.model, self.request.user, lookup)
        if instance is None:
            raise NotFound()
        self.check_object_permissions(self.request, instance)
        return instance

    def create(self, request, *args, **kwargs):
        record_id = request.data.get("id")
        if record_id:
            saved = upsert_owned(
                self.queryset.model,
                self.get_serializer_class(),
                request.user,
                request.data,
                self.get_serializer_context(),
            )
            created = saved.created_at == saved.updated_at
            return Response(
                self.get_serializer(saved).data,
                status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
            )
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        saved = serializer.save(owner=request.user)
        return Response(self.get_serializer(saved).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        lookup = kwargs.get(self.lookup_field)
        existing = owned_or_404(self.queryset.model, request.user, lookup)
        payload = dict(request.data)
        payload["id"] = lookup
        saved = upsert_owned(
            self.queryset.model,
            self.get_serializer_class(),
            request.user,
            payload,
            self.get_serializer_context(),
        )
        status_code = status.HTTP_200_OK if existing is not None else status.HTTP_201_CREATED
        return Response(self.get_serializer(saved).data, status=status_code)

    def perform_destroy(self, instance):
        instance.soft_delete()

    @action(detail=False, methods=["put"], url_path="upsert")
    def upsert(self, request):
        saved = upsert_owned(
            self.queryset.model,
            self.get_serializer_class(),
            request.user,
            request.data,
            self.get_serializer_context(),
        )
        return Response(self.get_serializer(saved).data)


class AccountViewSet(OwnedViewSet):
    queryset = Account.objects.all()
    serializer_class = AccountSerializer


class CategoryViewSet(OwnedViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer


class TransactionViewSet(OwnedViewSet):
    queryset = Transaction.objects.all()
    serializer_class = TransactionSerializer


class BudgetViewSet(OwnedViewSet):
    queryset = Budget.objects.all()
    serializer_class = BudgetSerializer


class RecurringTransactionViewSet(OwnedViewSet):
    queryset = RecurringTransaction.objects.all()
    serializer_class = RecurringTransactionSerializer
