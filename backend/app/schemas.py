from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Name = Annotated[str, Field(min_length=1, max_length=180)]
Username = Annotated[str, Field(min_length=2, max_length=60, pattern=r"^[\w.@-]+$")]
Password = Annotated[str, StringConstraints(strip_whitespace=False, min_length=8, max_length=128)]
Stock = Annotated[Decimal, Field(ge=0, max_digits=15, decimal_places=3)]
Quantity = Annotated[Decimal, Field(gt=0, max_digits=15, decimal_places=3)]
Price = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]


class Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class Login(BaseModel):
    username: str = Field(min_length=1, max_length=60)
    password: str = Field(min_length=1, max_length=128)


class Credentials(BaseModel):
    password: Password
    confirmation: Password


class PasswordChange(Credentials):
    current_password: str = Field(min_length=1, max_length=128)


class Person(Input):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)


class ProfileChange(Person):
    version: int = Field(gt=0)


class EmployeeInput(Person, Credentials):
    username: Username


class EmployeePatch(Input):
    version: int = Field(gt=0)
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    username: Username | None = None
    active: bool | None = None


class CategoryInput(Input):
    name: str = Field(min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=400)


class CategoryPatch(Input):
    version: int = Field(gt=0)
    name: str | None = Field(default=None, min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=400)
    active: bool | None = None


class SupplierInput(Input):
    name: Name
    ruc: str = Field(pattern=r"^[0-9]{11}$")
    address: str | None = Field(default=None, max_length=255)
    contact: str | None = Field(default=None, max_length=140)
    phone: str | None = Field(default=None, max_length=45)
    email: str | None = Field(default=None, max_length=160, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


class SupplierPatch(Input):
    version: int = Field(gt=0)
    name: Name | None = None
    ruc: str | None = Field(default=None, pattern=r"^[0-9]{11}$")
    address: str | None = Field(default=None, max_length=255)
    contact: str | None = Field(default=None, max_length=140)
    phone: str | None = Field(default=None, max_length=45)
    email: str | None = Field(default=None, max_length=160, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    active: bool | None = None


class UnitInput(Input):
    name: str = Field(min_length=1, max_length=70)
    decimal_allowed: bool


class ProductInput(Input):
    name: Name
    description: str | None = Field(default=None, max_length=500)
    category_id: int = Field(gt=0)
    unit_id: int = Field(gt=0)
    stock_minimum: Stock
    price: Price | None = None


class ProductCreate(ProductInput):
    initial_stock: Stock = Decimal(0)


class ProductPatch(Input):
    version: int = Field(gt=0)
    name: Name | None = None
    description: str | None = Field(default=None, max_length=500)
    category_id: int | None = Field(default=None, gt=0)
    unit_id: int | None = Field(default=None, gt=0)
    stock_minimum: Stock | None = None
    price: Price | None = None
    active: bool | None = None


class MovementInput(Input):
    product_id: int = Field(gt=0)
    category_id: int = Field(gt=0)
    kind: Literal["entrada", "salida", "ajuste"]
    direction: Literal["sumar", "restar"] | None = None
    quantity: Quantity
    supplier_id: int | None = Field(default=None, gt=0)
    reason: str | None = Field(default=None, max_length=90)
    note: str | None = Field(default=None, max_length=160)

