from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import obtener_sesion
from app.dependencies import obtener_usuario_actual, requerir_administrador
from app.models.movimientos import Movimiento, TipoMovimiento
from app.models.productos import Producto
from app.models.usuarios import RolUsuario, Usuario
from app.schemas.movimientos import AjusteCrear, MovimientoCrear, MovimientoRespuesta
from app.services.auditoria import registrar_auditoria

router = APIRouter(prefix="/api/movimientos", tags=["Movimientos de stock"])


@router.get("", response_model=list[MovimientoRespuesta])
def listar_movimientos(db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> list[Movimiento]:
    consulta = select(Movimiento).order_by(Movimiento.fecha_hora.desc())
    if usuario.rol != RolUsuario.ADMINISTRADOR:
        consulta = consulta.where(Movimiento.id_usuario == usuario.id_usuario)
    return list(db.scalars(consulta).all())


def obtener_producto_activo(db: Session, id_producto: int) -> Producto:
    producto = db.get(Producto, id_producto)
    if producto is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")
    if not producto.activo:
        raise HTTPException(status_code=400, detail="El producto está inactivo.")
    return producto


def guardar_movimiento(db: Session, producto: Producto, usuario: Usuario, tipo: TipoMovimiento, cantidad: int, stock_posterior: int, motivo: str | None) -> Movimiento:
    movimiento = Movimiento(id_producto=producto.id_producto, id_usuario=usuario.id_usuario, tipo=tipo, cantidad=cantidad, stock_anterior=producto.stock_actual, stock_posterior=stock_posterior, motivo=motivo.strip() if motivo else None)
    producto.stock_actual = stock_posterior
    db.add(movimiento)
    db.commit()
    db.refresh(movimiento)
    return movimiento


@router.post("/entrada", response_model=MovimientoRespuesta, status_code=201)
def registrar_entrada(datos: MovimientoCrear, db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> Movimiento:
    producto = obtener_producto_activo(db, datos.id_producto)
    return guardar_movimiento(db, producto, usuario, TipoMovimiento.ENTRADA, datos.cantidad, producto.stock_actual + datos.cantidad, datos.motivo)


@router.post("/salida", response_model=MovimientoRespuesta, status_code=201)
def registrar_salida(datos: MovimientoCrear, db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> Movimiento:
    producto = obtener_producto_activo(db, datos.id_producto)
    if datos.cantidad > producto.stock_actual:
        raise HTTPException(status_code=409, detail="Stock insuficiente para registrar la salida.")
    return guardar_movimiento(db, producto, usuario, TipoMovimiento.SALIDA, -datos.cantidad, producto.stock_actual - datos.cantidad, datos.motivo)


@router.post("/ajuste", response_model=MovimientoRespuesta, status_code=201)
def registrar_ajuste(datos: AjusteCrear, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Movimiento:
    producto = obtener_producto_activo(db, datos.id_producto)
    diferencia = datos.stock_nuevo - producto.stock_actual
    movimiento = Movimiento(id_producto=producto.id_producto, id_usuario=administrador.id_usuario, tipo=TipoMovimiento.AJUSTE, cantidad=diferencia, stock_anterior=producto.stock_actual, stock_posterior=datos.stock_nuevo, motivo=datos.motivo.strip())
    producto.stock_actual = datos.stock_nuevo
    db.add(movimiento)
    db.flush()
    registrar_auditoria(db, administrador, "AJUSTAR_STOCK", "PRODUCTO", producto.id_producto, f"Stock ajustado de {movimiento.stock_anterior} a {movimiento.stock_posterior}. Motivo: {movimiento.motivo}")
    db.commit()
    db.refresh(movimiento)
    return movimiento
