from getpass import getpass

from sqlalchemy import select

from .core.security import hash_password
from .db import SessionLocal
from .models import Account
from .schemas.accounts import EmployeeInput
from .services.records import name_key


def create_admin(first_name: str, last_name: str, username: str, password: str) -> None:
    data = EmployeeInput(first_name=first_name, last_name=last_name, username=username, password=password, confirmation=password)
    with SessionLocal.begin() as db:
        if db.scalar(select(Account.id).where(Account.role == "admin")):
            raise ValueError("La cuenta de administrador ya existe.")
        username = name_key(data.username)
        if db.scalar(select(Account.id).where(Account.username == username)):
            raise ValueError("Este usuario ya está registrado.")
        db.add(Account(
            first_name=data.first_name, last_name=data.last_name, username=username,
            password_hash=hash_password(data.password), role="admin",
        ))


def main():
    username = input("Nombre de usuario del administrador: ")
    first_name = input("Nombres: ")
    last_name = input("Apellidos: ")
    password = getpass("Contraseña (mínimo 8 caracteres): ")
    if password != getpass("Confirma la contraseña: "):
        raise SystemExit("Las contraseñas no coinciden.")
    try:
        create_admin(first_name, last_name, username, password)
    except ValueError:
        raise SystemExit("No se pudo crear la cuenta. Revisa los valores o si ya existe un administrador.") from None
    print("Cuenta de administrador creada.")


if __name__ == "__main__":
    main()

