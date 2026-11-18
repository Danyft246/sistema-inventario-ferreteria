import os

from sqlalchemy import select

from app import models  # Carga todos los modelos en Base.metadata.
from app.database.base import Base
from app.database.session import SessionLocal, engine
from app.models.usuarios import RolUsuario, Usuario
from app.security.contrasenas import generar_hash_contrasena


ADMIN_USUARIO = os.getenv("ADMIN_USUARIO", "admin")
ADMIN_CONTRASENA = os.getenv("ADMIN_CONTRASENA", "Admin1234")


def crear_tablas() -> None:
    Base.metadata.create_all(bind=engine)


def crear_administrador_inicial() -> bool:
    with SessionLocal() as db:
        administrador = db.scalar(select(Usuario).where(Usuario.rol == RolUsuario.ADMINISTRADOR))
        if administrador is not None:
            return False
        db.add(Usuario(nombre_usuario=ADMIN_USUARIO, nombre_completo="Administrador principal", contrasena_hash=generar_hash_contrasena(ADMIN_CONTRASENA), rol=RolUsuario.ADMINISTRADOR))
        db.commit()
        return True


def inicializar_base_datos() -> bool:
    crear_tablas()
    return crear_administrador_inicial()


if __name__ == "__main__":
    administrador_creado = inicializar_base_datos()
    print("Base de datos y tablas creadas correctamente.")
    if administrador_creado:
        print(f"Administrador inicial: {ADMIN_USUARIO} / {ADMIN_CONTRASENA}")
