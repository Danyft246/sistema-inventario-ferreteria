from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base
from app.services.errores import ReglaNegocioError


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

    _stock_actual: Mapped[int] = mapped_column(
        "stock_actual",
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
    def stock_actual(self) -> int:
        return self._stock_actual if self._stock_actual is not None else 0

    def _validar_operacion(self, cantidad: int, permite_cero: bool = False) -> None:
        if not self.activo:
            raise ReglaNegocioError("El producto está inactivo.")
        if type(cantidad) is not int or cantidad < 0 or (cantidad == 0 and not permite_cero):
            raise ReglaNegocioError("La cantidad debe ser un entero válido.")

    def registrar_entrada(self, cantidad: int) -> None:
        self._validar_operacion(cantidad)
        self._stock_actual = self.stock_actual + cantidad

    def registrar_salida(self, cantidad: int) -> None:
        self._validar_operacion(cantidad)
        if cantidad > self.stock_actual:
            raise ReglaNegocioError("Stock insuficiente para registrar la salida.", 409)
        self._stock_actual = self.stock_actual - cantidad

    def ajustar_stock(self, stock_nuevo: int) -> None:
        self._validar_operacion(stock_nuevo, permite_cero=True)
        self._stock_actual = stock_nuevo

    @property
    def estado_stock(self) -> str:
        if not self.activo:
            return "INACTIVO"
        if self.stock_actual == 0:
            return "AGOTADO"
        if self.stock_actual <= self.stock_minimo:
            return "STOCK_BAJO"
        return "DISPONIBLE"
