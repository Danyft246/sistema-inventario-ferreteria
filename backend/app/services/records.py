from decimal import Decimal
from unicodedata import normalize

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..models import Account, Audit, Category, Unit


def name_key(value: str) -> str:
    return normalize("NFKC", value).casefold()


def contains(column, value: str):
    return column.icontains(value, autoescape=True)


def save_changes(db: Session, commit_transaction: bool) -> None:
    try:
        if commit_transaction:
            db.commit()
        else:
            db.flush()
    except IntegrityError as error:
        db.rollback()
        constraint_name = None
        diagnostics = getattr(error.orig, "diag", None)
        if diagnostics is not None:
            constraint_name = getattr(diagnostics, "constraint_name", None)
        duplicate_errors = {
            "accounts_username_key": ("username", "Este usuario ya está registrado."),
            "suppliers_ruc_key": ("ruc", "Este RUC ya está registrado."),
            "categories_name_key_key": ("name", "Esta categoría ya existe."),
            "units_name_key_key": ("name", "Esta unidad ya existe."),
        }
        duplicate = duplicate_errors.get(constraint_name)
        if duplicate:
            field, message = duplicate
            raise HTTPException(409, {"message": message, "field": field}) from error
        raise


def commit(db: Session) -> None:
    save_changes(db, commit_transaction=True)


def flush(db: Session) -> None:
    save_changes(db, commit_transaction=False)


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
    changes = {}
    for field, value in fields.items():
        if value is None and field not in nullable:
            raise HTTPException(422, {"message": "Completa este campo.", "field": field})
        if getattr(record, field) != value:
            changes[field] = value
    return changes


def as_json(value):
    if isinstance(value, Decimal):
        return str(value)
    return value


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
            previous_record = db.get(entity, previous)
            updated_record = db.get(entity, value)
            detail[field] = {"before": previous_record.name, "after": updated_record.name}
        else:
            detail[field] = {"before": as_json(previous), "after": as_json(value)}
        setattr(record, field, value)
    record.version += 1
    action = "edicion"
    if "active" in changes:
        if changes["active"]:
            action = "activacion"
        else:
            action = "desactivacion"
    audit(db, actor, area, action, record, label, detail)


def paginate(db: Session, statement, order, page: int, size: int, serialize):
    count_query = select(func.count()).select_from(statement.order_by(None).subquery())
    total = db.scalar(count_query) or 0
    first_record = (page - 1) * size
    page_query = statement.order_by(*order).offset(first_record).limit(size)
    records = db.scalars(page_query).all()
    items = []
    for record in records:
        items.append(serialize(record))
    return {"items": items, "total": total, "page": page, "size": size}
