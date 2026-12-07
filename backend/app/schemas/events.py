from typing import Literal

from pydantic import Field

from .common import Input, Quantity


class MovementInput(Input):
    product_id: int = Field(gt=0)
    category_id: int = Field(gt=0)
    kind: Literal["entrada", "salida", "ajuste"]
    direction: Literal["sumar", "restar"] | None = None
    quantity: Quantity
    supplier_id: int | None = Field(default=None, gt=0)
    reason: str | None = Field(default=None, max_length=90)
    note: str | None = Field(default=None, max_length=160)
