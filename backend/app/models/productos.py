from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class Producto(Base):
    __tablename__ = "productos"

    id_producto: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    codigo: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        unique=True,
    )

    nombre: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    descripcion: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    id_categoria: Mapped[int] = mapped_column(
        ForeignKey("categorias.id_categoria"),
        nullable=False,
    )

    unidad_medida: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
    )

    stock_actual: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )

    stock_minimo: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )

    activo: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )

    fecha_creacion: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        server_default=func.current_timestamp(),
    )

    @property
    def estado_stock(self) -> str:
        if not self.activo:
            return "INACTIVO"
        if self.stock_actual == 0:
            return "AGOTADO"
        if self.stock_actual <= self.stock_minimo:
            return "STOCK_BAJO"
        return "DISPONIBLE"
