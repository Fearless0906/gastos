from rest_framework import serializers


class DecimalStringField(serializers.DecimalField):
    """Money field that accepts decimal strings and rejects JSON floats."""

    def __init__(self, **kwargs):
        kwargs.setdefault("max_digits", 12)
        kwargs.setdefault("decimal_places", 2)
        kwargs.setdefault("coerce_to_string", True)
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        if isinstance(data, float):
            raise serializers.ValidationError("Amounts must be decimal strings, not JSON floats.")
        if isinstance(data, bool):
            raise serializers.ValidationError("Amounts must be decimal strings.")
        return super().to_internal_value(data)
