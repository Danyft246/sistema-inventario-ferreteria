from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select

from .models import Account, UserSession
from .presenters import account_view
from .schemas import Credentials, EmployeeInput, EmployeePatch, Login, PasswordChange, ProfileChange
from .security import (
    DUMMY_PASSWORD_HASH, Actor, Admin, Db, create_session, current_session,
    hash_password, revoke_sessions, verify_password,
)
from .services import apply_changes, audit, commit, contains, flush, get_record, name_key, paginate, versioned_changes

router = APIRouter()


def confirm(payload: Credentials) -> None:
    if payload.password != payload.confirmation:
        raise HTTPException(422, {"message": "Las contraseñas no coinciden.", "field": "confirmation"})


def unique_username(db: Db, username: str, own_id: int | None = None):
    account = db.scalar(select(Account).where(Account.username == username))
    if account and account.id != own_id:
        raise HTTPException(409, {"message": "Este usuario ya está registrado.", "field": "username"})


@router.post("/sesion/login")
def login(data: Login, db: Db):
    account = db.scalar(select(Account).where(Account.username == name_key(data.username.strip())).with_for_update())
    valid = verify_password(data.password, account.password_hash if account else DUMMY_PASSWORD_HASH)
    if not account or not valid:
        raise HTTPException(401, "Usuario o contraseña incorrectos.")
    if not account.active:
        raise HTTPException(401, detail={"code": "account_inactive", "message": "Tu cuenta ha sido desactivada."})
    token = create_session(db, account)
    commit(db)
    return {"token": token, "account": account_view(account)}


@router.get("/sesion")
def session(account: Actor):
    return account_view(account)


@router.post("/sesion/logout", status_code=204)
def logout(db: Db, state: Annotated[tuple[UserSession, Account], Depends(current_session)]):
    state[0].revoked = True
    commit(db)
    return Response(status_code=204)


@router.get("/perfil")
def profile(account: Actor):
    return account_view(account)


@router.patch("/perfil")
def edit_profile(data: ProfileChange, db: Db, actor: Admin):
    account = get_record(db, Account, actor.id, lock=True)
    changes = versioned_changes(account, data)
    apply_changes(db, actor, "perfil", account, account.username, changes)
    commit(db)
    return account_view(account)


@router.post("/perfil/cambiar-contrasena")
def change_password(data: PasswordChange, db: Db, actor: Admin):
    confirm(data)
    account = get_record(db, Account, actor.id, lock=True)
    if not verify_password(data.current_password, account.password_hash):
        raise HTTPException(422, {"message": "La contraseña actual es incorrecta.", "field": "current_password"})
    account.password_hash = hash_password(data.password)
    revoke_sessions(db, account.id)
    token = create_session(db, account)
    audit(db, actor, "perfil", "contrasena", account, account.username)
    commit(db)
    return {"token": token, "account": account_view(account)}


@router.get("/empleados")
def employees(
    db: Db, actor: Admin, q: str = "", active: bool | None = None, sort: str = "name",
    page: int = Query(1, ge=1), size: int = Query(10, ge=1, le=50),
):
    query = select(Account).where(Account.role == "employee")
    if active is not None:
        query = query.where(Account.active == active)
    if q:
        query = query.where(contains(Account.username, q))
    order = {"recent": Account.created_at.desc(), "old": Account.created_at.asc()}.get(sort, Account.username)
    return paginate(db, query, [order, Account.id], page, size, account_view)


@router.post("/empleados", status_code=201)
def create_employee(data: EmployeeInput, db: Db, actor: Admin):
    confirm(data)
    username = name_key(data.username)
    unique_username(db, username)
    account = Account(
        username=username, password_hash=hash_password(data.password),
        first_name=data.first_name, last_name=data.last_name, role="employee",
    )
    db.add(account)
    flush(db)
    audit(db, actor, "cuentas", "creacion", account, account.username)
    commit(db)
    return account_view(account)


def employee_for_edit(db: Db, account_id: int):
    account = get_record(db, Account, account_id, lock=True)
    if account.role != "employee":
        raise HTTPException(404, "La cuenta de empleado no está disponible.")
    return account


@router.get("/empleados/{account_id}")
def employee_record(account_id: int, db: Db, actor: Admin):
    account = get_record(db, Account, account_id)
    if account.role != "employee":
        raise HTTPException(404, "La cuenta de empleado no está disponible.")
    return account_view(account)


@router.patch("/empleados/{account_id}")
def edit_employee(account_id: int, data: EmployeePatch, db: Db, actor: Admin):
    account = employee_for_edit(db, account_id)
    changes = versioned_changes(account, data)
    if "username" in changes:
        changes["username"] = name_key(changes["username"])
        unique_username(db, changes["username"], account.id)
        if changes["username"] == account.username:
            changes.pop("username")
    apply_changes(db, actor, "cuentas", account, account.username, changes)
    if changes.get("active") is False:
        revoke_sessions(db, account.id)
    commit(db)
    return account_view(account)


@router.post("/empleados/{account_id}/restablecer-contrasena", status_code=204)
def reset_password(account_id: int, data: Credentials, db: Db, actor: Admin):
    confirm(data)
    account = employee_for_edit(db, account_id)
    account.password_hash = hash_password(data.password)
    revoke_sessions(db, account.id)
    audit(db, actor, "cuentas", "contrasena", account, account.username)
    commit(db)
    return Response(status_code=204)

