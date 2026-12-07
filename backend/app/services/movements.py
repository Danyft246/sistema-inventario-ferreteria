from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import Account, Category, Movement, Product, Supplier, Unit
from ..schemas.events import MovementInput
from .quantities import quantity_rule
from .records import get_record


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
    options = []
    for group, reasons in REASON_GROUPS.items():
        is_loss = group not in ("Corrección de registro", "Otros")
        for reason in reasons:
            directions = ["restar"]
            if reason in ("Corrección de inventario", "Otro motivo"):
                directions = ["sumar", "restar"]
            options.append({
                "name": reason,
                "group": group,
                "loss": is_loss,
                "directions": directions,
            })
    return options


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
            allowed_reasons = []
            for option in adjustment_reasons():
                if direction in option["directions"]:
                    allowed_reasons.append(option["name"])
            if reason not in allowed_reasons:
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
        field = "quantity"
        if opening:
            field = "initial_stock"
        rule = quantity_rule(unit)
        rule.validate(amount, field)

        previous_stock = Decimal(product.stock)
        if direction == "sumar":
            current = previous_stock + amount
        else:
            current = previous_stock - amount
        if current < 0:
            raise HTTPException(409, {
                "code": "insufficient_stock", "message": f"Stock disponible: {previous_stock.normalize():f} {unit.name}.",
                "field": "quantity", "stock": str(previous_stock),
            })
        if current >= Decimal("1000000000000"):
            raise HTTPException(422, {"message": "El stock resultante excede el máximo permitido.", "field": "quantity"})
        supplier_id = None
        if supplier is not None:
            supplier_id = supplier.id

        product.stock = current
        movement = Movement(
            product_id=product.id,
            actor_id=self._actor.id,
            supplier_id=supplier_id,
            product_name=product.name,
            unit_name=unit.name,
            kind=kind,
            direction=direction,
            quantity=amount,
            stock_before=previous_stock,
            stock_after=current,
            reason=reason,
            note=note,
            opening=opening,
        )
        self._db.add(movement)
        return movement
