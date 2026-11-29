"""Operaciones de stock y su registro en una misma transacción."""
from abc import ABC, abstractmethod

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.movimientos import Movimiento, TipoMovimiento
from app.models.productos import Producto
from app.models.usuarios import Usuario
from app.security.permisos import Accion, permisos_para
from app.services.auditoria import registrar_auditoria
from app.services.errores import ReglaNegocioError


class OperacionStock(ABC):
    tipo: TipoMovimiento
    permiso = Accion.REGISTRAR_MOVIMIENTO

    def __init__(self, valor: int, motivo: str | None = None):
        self._valor = valor
        self._motivo = motivo.strip() if motivo else None

    @abstractmethod
    def aplicar(self, producto: Producto) -> None:
        """Cada operación modifica el producto mediante sus métodos."""

    def crear_registro(self, producto: Producto, usuario: Usuario) -> Movimiento:
        if not usuario.activo or not permisos_para(usuario.rol).permite(self.permiso):
            raise ReglaNegocioError("No tiene permiso para esta operación.", 403)
        anterior = producto.stock_actual
        self.aplicar(producto)
        return Movimiento(
            id_producto=producto.id_producto, id_usuario=usuario.id_usuario,
            tipo=self.tipo, cantidad=producto.stock_actual - anterior,
            stock_anterior=anterior, stock_posterior=producto.stock_actual,
            motivo=self._motivo,
        )


class EntradaStock(OperacionStock):
    tipo = TipoMovimiento.ENTRADA

    def aplicar(self, producto: Producto) -> None:
        producto.registrar_entrada(self._valor)


class SalidaStock(OperacionStock):
    tipo = TipoMovimiento.SALIDA

    def aplicar(self, producto: Producto) -> None:
        producto.registrar_salida(self._valor)


class AjusteStock(OperacionStock):
    tipo = TipoMovimiento.AJUSTE
    permiso = Accion.AJUSTAR_STOCK

    def aplicar(self, producto: Producto) -> None:
        if not self._motivo or len(self._motivo) < 3:
            raise ReglaNegocioError("Debe indicar un motivo para el ajuste.")
        producto.ajustar_stock(self._valor)


class ServicioMovimientos:
    def __init__(self, db: Session):
        self._db = db

    def registrar(self, id_producto: int, usuario: Usuario, operacion: OperacionStock) -> Movimiento:
        try:
            # Reservar escritura antes de leer el saldo evita actualizaciones
            # perdidas entre peticiones concurrentes en SQLite.
            self._db.execute(text("UPDATE productos SET stock_actual = stock_actual WHERE id_producto = :id"), {"id": id_producto})
            producto = self._db.get(Producto, id_producto, populate_existing=True)
            if producto is None:
                raise ReglaNegocioError("Producto no encontrado.", 404)
            movimiento = operacion.crear_registro(producto, usuario)
            self._db.add(movimiento)
            self._db.flush()
            if movimiento.tipo == TipoMovimiento.AJUSTE:
                registrar_auditoria(
                    self._db, usuario, "AJUSTAR_STOCK", "PRODUCTO", id_producto,
                    f"Stock ajustado de {movimiento.stock_anterior} a {movimiento.stock_posterior}. Motivo: {movimiento.motivo}",
                )
            self._db.commit()
            self._db.refresh(movimiento)
            return movimiento
        except Exception:
            self._db.rollback()
            raise

