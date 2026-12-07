from datetime import datetime
from decimal import Decimal

from sqlalchemy import JSON, Boolean, CheckConstraint, DateTime, ForeignKey, Index, Numeric, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class Record(Base):
    __abstract__ = True

    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class EditableRecord(Record):
    __abstract__ = True

    version: Mapped[int] = mapped_column(default=1, server_default="1")
    active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("true"), index=True)


class Account(EditableRecord):
    __tablename__ = "accounts"
    __table_args__ = (
        CheckConstraint("role in ('admin', 'employee')", name="valid_role"),
        Index("one_administrator", "role", unique=True, postgresql_where=text("role = 'admin'")),
    )

    username: Mapped[str] = mapped_column(String(60), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(12))


class UserSession(Record):
    __tablename__ = "sessions"

    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    account_id: Mapped[int] = mapped_column(ForeignKey("accounts.id"), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))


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


class Movement(Record):
    __tablename__ = "movements"
    __table_args__ = (
        CheckConstraint("kind in ('entrada', 'salida', 'ajuste')", name="valid_movement_kind"),
        CheckConstraint("direction in ('sumar', 'restar')", name="valid_direction"),
        CheckConstraint("quantity > 0 and stock_before >= 0 and stock_after >= 0", name="valid_movement_balance"),
        CheckConstraint("stock_after = stock_before + case when direction = 'sumar' then quantity else -quantity end", name="movement_balance_matches"),
        CheckConstraint("(kind = 'entrada' and direction = 'sumar' and ((opening and supplier_id is null) or (not opening and supplier_id is not null))) or (kind = 'salida' and direction = 'restar' and not opening and supplier_id is null) or (kind = 'ajuste' and not opening and supplier_id is null and reason is not null)", name="movement_requirements"),
    )

    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    actor_id: Mapped[int] = mapped_column(ForeignKey("accounts.id"), index=True)
    supplier_id: Mapped[int | None] = mapped_column(ForeignKey("suppliers.id"))
    product_name: Mapped[str] = mapped_column(String(180))
    unit_name: Mapped[str] = mapped_column(String(70))
    kind: Mapped[str] = mapped_column(String(12), index=True)
    direction: Mapped[str] = mapped_column(String(10))
    quantity: Mapped[Decimal] = mapped_column(Numeric(15, 3))
    stock_before: Mapped[Decimal] = mapped_column(Numeric(15, 3))
    stock_after: Mapped[Decimal] = mapped_column(Numeric(15, 3))
    reason: Mapped[str | None] = mapped_column(String(90))
    note: Mapped[str | None] = mapped_column(String(160))
    opening: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))


class Audit(Record):
    __tablename__ = "audit"

    actor_id: Mapped[int] = mapped_column(ForeignKey("accounts.id"), index=True)
    area: Mapped[str] = mapped_column(String(40), index=True)
    action: Mapped[str] = mapped_column(String(40), index=True)
    record_id: Mapped[int]
    record_label: Mapped[str] = mapped_column(String(180))
    changes: Mapped[dict] = mapped_column(JSON)

