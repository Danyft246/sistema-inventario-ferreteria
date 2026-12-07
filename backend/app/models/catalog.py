from decimal import Decimal

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .base import EditableRecord, Record


class Category(EditableRecord):
    __tablename__ = "categories"

    name: Mapped[str] = mapped_column(String(140))
    name_key: Mapped[str] = mapped_column(String(180), unique=True)
    description: Mapped[str | None] = mapped_column(Text)


class Unit(Record):
    __tablename__ = "units"

    name: Mapped[str] = mapped_column(String(70))
    name_key: Mapped[str] = mapped_column(String(90), unique=True)
    decimal_allowed: Mapped[bool] = mapped_column(Boolean)


class Supplier(EditableRecord):
    __tablename__ = "suppliers"

    name: Mapped[str] = mapped_column(String(180))
    ruc: Mapped[str] = mapped_column(String(11), unique=True)
    address: Mapped[str | None] = mapped_column(String(255))
    contact: Mapped[str | None] = mapped_column(String(140))
    phone: Mapped[str | None] = mapped_column(String(45))
    email: Mapped[str | None] = mapped_column(String(160))


class Product(EditableRecord):
    __tablename__ = "products"
    __table_args__ = (
        CheckConstraint("stock >= 0 and stock_minimum >= 0", name="nonnegative_stock"),
        CheckConstraint("price is null or price >= 0", name="nonnegative_price"),
    )

    name: Mapped[str] = mapped_column(String(180))
    description: Mapped[str | None] = mapped_column(Text)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), index=True)
    unit_id: Mapped[int] = mapped_column(ForeignKey("units.id"))
    stock: Mapped[Decimal] = mapped_column(Numeric(15, 3), default=0, server_default="0")
    stock_minimum: Mapped[Decimal] = mapped_column(Numeric(15, 3))
    price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
