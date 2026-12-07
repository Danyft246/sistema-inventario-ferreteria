from decimal import Decimal

from pydantic import Field

from .common import Input, Name, Price, Stock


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
