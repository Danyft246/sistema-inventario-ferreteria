from abc import ABC, abstractmethod
from decimal import Decimal
from unicodedata import normalize

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .models import Account, Audit, Category, Movement, Product, Supplier, Unit
from .schemas import MovementInput


def name_key(value: str) -> str:
    return normalize("NFKC", value).casefold()


def contains(column, value: str):
    return column.icontains(value, autoescape=True)


def persist(db: Session, operation) -> None:
    try:
        operation()
    except IntegrityError as error:
        db.rollback()
        duplicate = {
            "accounts_username_key": ("username", "Este usuario ya está registrado."),
            "suppliers_ruc_key": ("ruc", "Este RUC ya está registrado."),
            "categories_name_key_key": ("name", "Esta categoría ya existe."),
            "units_name_key_key": ("name", "Esta unidad ya existe."),
        }.get(getattr(getattr(error.orig, "diag", None), "constraint_name", None))
        if duplicate:
            field, message = duplicate
            raise HTTPException(409, {"message": message, "field": field}) from error
        raise


def commit(db: Session) -> None:
    persist(db, db.commit)


def flush(db: Session) -> None:
    persist(db, db.flush)


def get_record(db: Session, entity, record_id: int, *, lock: bool = False):
    query = select(entity).where(entity.id == record_id)
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    record = db.scalar(query)
    if record is None:
        raise HTTPException(404, "El registro no está disponible.")
    return record


def versioned_changes(record, payload, *, nullable=()) -> dict:
    if record.version != payload.version:
        raise HTTPException(409, {
            "code": "edit_conflict",
            "message": "Alguien actualizó este registro mientras lo editabas. Revisa los datos actuales.",
        })
    fields = payload.model_dump(exclude_unset=True, exclude={"version"})
    for field, value in fields.items():
        if value is None and field not in nullable:
            raise HTTPException(422, {"message": "Completa este campo.", "field": field})
    return {field: value for field, value in fields.items() if getattr(record, field) != value}


def as_json(value):
    return str(value) if isinstance(value, Decimal) else value


def audit(db: Session, actor: Account, area: str, action: str, record, label: str, changes: dict | None = None):
    db.add(Audit(
        actor_id=actor.id, area=area, action=action, record_id=record.id,
        record_label=label, changes=changes or {},
    ))


def apply_changes(db: Session, actor: Account, area: str, record, label: str, changes: dict):
    if not changes:
        return
    detail = {}
    display_fields = {"category_id": Category, "unit_id": Unit}
    for field, value in changes.items():
        previous = getattr(record, field)
        if field in display_fields:
            entity = display_fields[field]
            detail[field] = {"before": db.get(entity, previous).name, "after": db.get(entity, value).name}
        else:
            detail[field] = {"before": as_json(previous), "after": as_json(value)}
        setattr(record, field, value)
    record.version += 1
    action = "activacion" if changes.get("active") is True else "desactivacion" if "active" in changes else "edicion"
    audit(db, actor, area, action, record, label, detail)


def paginate(db: Session, statement, order, page: int, size: int, serialize):
    total = db.scalar(select(func.count()).select_from(statement.order_by(None).subquery())) or 0
    records = db.scalars(statement.order_by(*order).offset((page - 1) * size).limit(size)).all()
    return {"items": [serialize(row) for row in records], "total": total, "page": page, "size": size}


# La abstracción expone una misma operación independientemente del tipo de unidad.
class QuantityRule(ABC):
    @abstractmethod
    def validate(self, value: Decimal, field: str) -> None:
        """Valida la precisión que admite la unidad."""


class WholeQuantity(QuantityRule):
    def validate(self, value: Decimal, field: str) -> None:
        if value != value.to_integral_value():
            raise HTTPException(422, {"message": "Esta unidad admite cantidades enteras.", "field": field})


class FractionalQuantity(QuantityRule):
    def validate(self, value: Decimal, field: str) -> None:
        if value != value.quantize(Decimal("0.001")):
            raise HTTPException(422, {"message": "Usa hasta tres decimales.", "field": field})


def quantity_rule(unit: Unit) -> QuantityRule:
    return FractionalQuantity() if unit.decimal_allowed else WholeQuantity()


REASON_GROUPS = {
    "Daño físico": ["Rotura o golpe", "Envase dañado", "Piezas faltantes", "Defecto de fabricación"],
    "Deterioro": ["Vencimiento", "Humedad", "Oxidación", "Contaminación", "Deterioro por exposición al sol"],
    "Merma operativa": ["Derrame", "Fuga", "Sobrante de corte no vendible", "Daño durante la manipulación", "Daño durante el traslado"],
    "Pérdida de inventario": ["Faltante detectado en conteo", "Extravío identificado", "Robo confirmado"],
    "Corrección de registro": ["Corrección de inventario", "Entrada duplicada", "Cantidad de entrada superior a la recibida", "Entrada registrada en el producto equivocado"],
    "Retiro de inventario": ["Retiro indicado por el fabricante", "Retiro por seguridad"],
    "Otros": ["Otro motivo"],
}


def adjustment_reasons():
    return [
        {"name": reason, "group": group, "loss": group not in ("Corrección de registro", "Otros"),
         "directions": ["sumar", "restar"] if reason in ("Corrección de inventario", "Otro motivo") else ["restar"]}
        for group, reasons in REASON_GROUPS.items() for reason in reasons
    ]


class MovementService:
    def __init__(self, db: Session, actor: Account):
        self._db = db
        self._actor = actor

    def register(self, data: MovementInput) -> Movement:
        product = get_record(self._db, Product, data.product_id, lock=True)
        category = self._db.get(Category, product.category_id)
        if not product.active or not category.active or data.category_id != product.category_id:
            raise HTTPException(409, "La categoría o el producto cambió. Selecciónalos de nuevo.")
        supplier = None
        reason = None
        note = None
        if data.kind == "entrada":
            if data.supplier_id is None:
                raise HTTPException(422, {"message": "Selecciona un proveedor.", "field": "supplier_id"})
            supplier = self._db.get(Supplier, data.supplier_id)
            if supplier is None or not supplier.active:
                raise HTTPException(422, {"message": "Selecciona un proveedor activo.", "field": "supplier_id"})
            direction = "sumar"
        elif data.kind == "salida":
            direction = "restar"
        else:
            if data.direction is None:
                raise HTTPException(422, {"message": "Elige si deseas sumar o restar.", "field": "direction"})
            direction = data.direction
            reason = data.reason
            allowed = {item["name"] for item in adjustment_reasons() if direction in item["directions"]}
            if reason not in allowed:
                raise HTTPException(422, {"message": "Selecciona un motivo válido.", "field": "reason"})
            if reason == "Otro motivo":
                if not data.note:
                    raise HTTPException(422, {"message": "Describe brevemente el motivo.", "field": "note"})
                note = data.note
        return self._apply(product, data.kind, direction, data.quantity, supplier, reason, note)

    def opening(self, product: Product, amount: Decimal) -> Movement:
        return self._apply(product, "entrada", "sumar", amount, opening=True)

    def _apply(
        self, product: Product, kind: str, direction: str, amount: Decimal,
        supplier: Supplier | None = None, reason: str | None = None,
        note: str | None = None, *, opening: bool = False,
    ) -> Movement:
        unit = self._db.get(Unit, product.unit_id)
        quantity_rule(unit).validate(amount, "initial_stock" if opening else "quantity")
        previous = Decimal(product.stock)
        current = previous + amount if direction == "sumar" else previous - amount
        if current < 0:
            raise HTTPException(409, {
                "code": "insufficient_stock", "message": f"Stock disponible: {previous.normalize():f} {unit.name}.",
                "field": "quantity", "stock": str(previous),
            })
        if current >= Decimal("1000000000000"):
            raise HTTPException(422, {"message": "El stock resultante excede el máximo permitido.", "field": "quantity"})
        product.stock = current
        movement = Movement(
            product_id=product.id, actor_id=self._actor.id, supplier_id=supplier.id if supplier else None,
            product_name=product.name, unit_name=unit.name, kind=kind, direction=direction,
            quantity=amount, stock_before=previous, stock_after=current, reason=reason, note=note, opening=opening,
        )
        self._db.add(movement)
        return movement

