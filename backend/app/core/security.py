import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Account, UserSession

Db = Annotated[Session, Depends(get_db)]
bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1)
    return f"{salt}:{digest.hex()}"


DUMMY_PASSWORD_HASH = hash_password(secrets.token_hex(24))


def verify_password(password: str, stored: str) -> bool:
    salt, digest = stored.split(":", maxsplit=1)
    candidate = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1)
    return hmac.compare_digest(candidate.hex(), digest)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(db: Session, account: Account) -> str:
    token = secrets.token_urlsafe(32)
    db.add(UserSession(
        account_id=account.id,
        token_hash=token_hash(token),
        expires_at=datetime.now(timezone.utc) + timedelta(hours=12),
    ))
    return token


def revoke_sessions(db: Session, account_id: int) -> None:
    db.execute(update(UserSession).where(UserSession.account_id == account_id).values(revoked=True))


def current_session(
    db: Db,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> tuple[UserSession, Account]:
    if credentials is None:
        raise HTTPException(401, "Inicia sesión para continuar.")
    result = db.execute(
        select(UserSession, Account)
        .join(Account, UserSession.account_id == Account.id)
        .where(UserSession.token_hash == token_hash(credentials.credentials))
    ).one_or_none()
    if result is None:
        raise HTTPException(401, "La sesión ha terminado.")
    session, account = result
    if not account.active:
        raise HTTPException(401, detail={"code": "account_inactive", "message": "Tu cuenta ha sido desactivada."})
    if session.revoked or session.expires_at <= datetime.now(timezone.utc):
        raise HTTPException(401, "La sesión ha terminado.")
    return session, account


def current_account(session: Annotated[tuple[UserSession, Account], Depends(current_session)]) -> Account:
    _, account = session
    return account


Actor = Annotated[Account, Depends(current_account)]


def admin_account(account: Actor) -> Account:
    if account.role != "admin":
        raise HTTPException(403, "Esta operación requiere una cuenta de administrador.")
    return account


Admin = Annotated[Account, Depends(admin_account)]

