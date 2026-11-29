from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import obtener_sesion
from app.dependencies import obtener_usuario_actual, requerir_administrador
from app.models.movimientos import Movimiento
from app.models.usuarios import Usuario
from app.schemas.movimientos import AjusteCrear, MovimientoCrear, MovimientoRespuesta
from app.security.permisos import Accion, permisos_para
from app.services.movimientos import AjusteStock, EntradaStock, SalidaStock, ServicioMovimientos

router = APIRouter(prefix="/api/movimientos", tags=["Movimientos de stock"])


@router.get("", response_model=list[MovimientoRespuesta])
def listar_movimientos(db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> list[Movimiento]:
    consulta = select(Movimiento).order_by(Movimiento.fecha_hora.desc())
    if not permisos_para(usuario.rol).permite(Accion.ADMINISTRAR):
        consulta = consulta.where(Movimiento.id_usuario == usuario.id_usuario)
    return list(db.scalars(consulta).all())


@router.post("/entrada", response_model=MovimientoRespuesta, status_code=201)
def registrar_entrada(datos: MovimientoCrear, db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> Movimiento:
    return ServicioMovimientos(db).registrar(datos.id_producto, usuario, EntradaStock(datos.cantidad, datos.motivo))


@router.post("/salida", response_model=MovimientoRespuesta, status_code=201)
def registrar_salida(datos: MovimientoCrear, db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> Movimiento:
    return ServicioMovimientos(db).registrar(datos.id_producto, usuario, SalidaStock(datos.cantidad, datos.motivo))


@router.post("/ajuste", response_model=MovimientoRespuesta, status_code=201)
def registrar_ajuste(datos: AjusteCrear, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Movimiento:
    return ServicioMovimientos(db).registrar(datos.id_producto, administrador, AjusteStock(datos.stock_nuevo, datos.motivo))
