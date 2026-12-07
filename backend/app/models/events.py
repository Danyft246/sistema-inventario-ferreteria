from decimal import Decimal

from sqlalchemy import JSON, Boolean, CheckConstraint, ForeignKey, Numeric, String, text
from sqlalchemy.orm import Mapped, mapped_column

from .base import Record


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
