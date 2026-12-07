from abc import ABC, abstractmethod
from decimal import Decimal

from fastapi import HTTPException

from ..models import Unit


class QuantityRule(ABC):
    @abstractmethod
    def validate(self, value: Decimal, field: str) -> None:
        pass


class WholeQuantity(QuantityRule):
    def validate(self, value: Decimal, field: str) -> None:
        if value != value.to_integral_value():
            raise HTTPException(422, {"message": "Esta unidad admite cantidades enteras.", "field": field})


class FractionalQuantity(QuantityRule):
    def validate(self, value: Decimal, field: str) -> None:
        if value != value.quantize(Decimal("0.001")):
            raise HTTPException(422, {"message": "Usa hasta tres decimales.", "field": field})


def quantity_rule(unit: Unit) -> QuantityRule:
    if unit.decimal_allowed:
        return FractionalQuantity()
    return WholeQuantity()
