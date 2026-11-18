from datetime import datetime
from enum import Enum

from sqlalchemy import Boolean, DateTime, Enum as SqlEnum, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class RolUsuario(str, Enum):
    ADMINISTRADOR = "ADMINISTRADOR"
    ENCARGADO_INVENTARIO = "ENCARGADO_INVENTARIO"


class Usuario(Base):
    __tablename__ = "usuarios"

    id_usuario: Mapped[int] = mapped_column(Integer, primary_key=True)
    nombre_usuario: Mapped[str] = mapped_column(
        String(50), nullable=False, unique=True
    )
    nombre_completo: Mapped[str] = mapped_column(String(150), nullable=False)
    contrasena_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    rol: Mapped[RolUsuario] = mapped_column(
        SqlEnum(RolUsuario, native_enum=False, length=30), nullable=False
    )
    activo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    fecha_creacion: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.current_timestamp()
    )
