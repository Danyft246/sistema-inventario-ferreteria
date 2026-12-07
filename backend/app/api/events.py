from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from ..core.security import Actor, Admin, Db
from ..models import Audit, Movement
from ..schemas.events import MovementInput
from ..services.movements import MovementService, adjustment_reasons
from ..services.records import commit, get_record, paginate
from .presenters import audit_view, movement_view

router = APIRouter()


def by_period(statement, entity, start, end):
    if start:
        statement = statement.where(entity.created_at >= start)
    if end:
        statement = statement.where(entity.created_at < end)
    return statement


def recent_first(entity, sort):
    if sort == "old":
        return [entity.created_at.asc(), entity.id.asc()]
    return [entity.created_at.desc(), entity.id.desc()]


@router.get("/motivos-ajuste")
def reasons(actor: Actor):
    return adjustment_reasons()


@router.get("/movimientos")
def movements(
    db: Db, actor: Actor, product_id: int | None = None, kind: str = "", reason: str = "",
    start: datetime | None = None, end: datetime | None = None, sort: str = "recent", losses: bool = False,
    page: int = Query(1, ge=1), size: int = Query(10, ge=1, le=50),
):
    statement = by_period(select(Movement), Movement, start, end)
    if actor.role == "employee":
        statement = statement.where(Movement.actor_id == actor.id)
    if product_id:
        statement = statement.where(Movement.product_id == product_id)
    if kind:
        statement = statement.where(Movement.kind == kind)
    if reason:
        statement = statement.where(Movement.reason == reason)
    if losses:
        loss_reasons = []
        for item in adjustment_reasons():
            if item["loss"]:
                loss_reasons.append(item["name"])
        statement = statement.where(Movement.kind == "ajuste", Movement.direction == "restar", Movement.reason.in_(loss_reasons))

    def show_movement(row):
        return movement_view(db, row)

    result = paginate(db, statement, recent_first(Movement, sort), page, size, show_movement)
    if losses and product_id:
        matching = statement.subquery()
        total = db.scalar(select(func.coalesce(func.sum(matching.c.quantity), 0)))
        result["quantity_total"] = str(total)
    return result


@router.post("/movimientos", status_code=201)
def create_movement(data: MovementInput, db: Db, actor: Actor):
    record = MovementService(db, actor).register(data)
    commit(db)
    return movement_view(db, record)


@router.get("/movimientos/{record_id}")
def movement(record_id: int, db: Db, actor: Actor):
    record = get_record(db, Movement, record_id)
    if actor.role == "employee" and record.actor_id != actor.id:
        raise HTTPException(404, "El movimiento no está disponible.")
    return movement_view(db, record)


@router.get("/auditoria")
def audit_events(
    db: Db, actor: Admin, actor_id: int | None = None, area: str = "", action: str = "",
    start: datetime | None = None, end: datetime | None = None, sort: str = "recent",
    page: int = Query(1, ge=1), size: int = Query(10, ge=1, le=50),
):
    statement = by_period(select(Audit), Audit, start, end)
    if actor_id:
        statement = statement.where(Audit.actor_id == actor_id)
    if area:
        statement = statement.where(Audit.area == area)
    if action:
        statement = statement.where(Audit.action == action)
    def show_event(row):
        return audit_view(db, row)

    return paginate(db, statement, recent_first(Audit, sort), page, size, show_event)


@router.get("/auditoria/{record_id}")
def audit_detail(record_id: int, db: Db, actor: Admin):
    return audit_view(db, get_record(db, Audit, record_id))

