from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database.session import obtener_sesion
from app.dependencies import requerir_administrador
from app.models.proveedores import Proveedor
from app.models.usuarios import Usuario
from app.schemas.proveedores import ProveedorActualizar, ProveedorCrear, ProveedorRespuesta
from app.services.auditoria import registrar_auditoria

router = APIRouter(prefix="/api/proveedores", tags=["Proveedores"])


@router.get("", response_model=list[ProveedorRespuesta])
def listar_proveedores(db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> list[Proveedor]:
    return list(db.scalars(select(Proveedor).order_by(Proveedor.fecha_creacion.desc())).all())


@router.get("/{id_proveedor}", response_model=ProveedorRespuesta)
def obtener_proveedor(id_proveedor: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Proveedor:
    proveedor = db.get(Proveedor, id_proveedor)
    if proveedor is None:
        raise HTTPException(status_code=404, detail="Proveedor no encontrado.")
    return proveedor


@router.post("", response_model=ProveedorRespuesta, status_code=201)
def crear_proveedor(datos: ProveedorCrear, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Proveedor:
    proveedor = Proveedor(nombre=datos.nombre.strip(), correo=str(datos.correo) if datos.correo else None, telefono=datos.telefono.strip() if datos.telefono else None)
    db.add(proveedor)
    try:
        db.flush()
        registrar_auditoria(db, administrador, "CREAR", "PROVEEDOR", proveedor.id_proveedor, f"Proveedor creado: {proveedor.nombre}")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="El proveedor ya existe.")
    db.refresh(proveedor)
    return proveedor


@router.put("/{id_proveedor}", response_model=ProveedorRespuesta)
def actualizar_proveedor(id_proveedor: int, datos: ProveedorActualizar, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Proveedor:
    proveedor = db.get(Proveedor, id_proveedor)
    if proveedor is None:
        raise HTTPException(status_code=404, detail="Proveedor no encontrado.")
    proveedor.nombre = datos.nombre.strip()
    proveedor.correo = str(datos.correo) if datos.correo else None
    proveedor.telefono = datos.telefono.strip() if datos.telefono else None
    try:
        registrar_auditoria(db, administrador, "EDITAR", "PROVEEDOR", proveedor.id_proveedor, f"Proveedor editado: {proveedor.nombre}")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="El proveedor ya existe.")
    db.refresh(proveedor)
    return proveedor


def cambiar_estado(id_proveedor: int, activo: bool, db: Session, administrador: Usuario) -> Proveedor:
    proveedor = db.get(Proveedor, id_proveedor)
    if proveedor is None:
        raise HTTPException(status_code=404, detail="Proveedor no encontrado.")
    proveedor.activo = activo
    accion = "ACTIVAR" if activo else "DESACTIVAR"
    registrar_auditoria(db, administrador, accion, "PROVEEDOR", proveedor.id_proveedor, f"Proveedor {accion.lower()}: {proveedor.nombre}")
    db.commit()
    db.refresh(proveedor)
    return proveedor


@router.patch("/{id_proveedor}/desactivar", response_model=ProveedorRespuesta)
def desactivar_proveedor(id_proveedor: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Proveedor:
    return cambiar_estado(id_proveedor, False, db, administrador)


@router.patch("/{id_proveedor}/activar", response_model=ProveedorRespuesta)
def activar_proveedor(id_proveedor: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Proveedor:
    return cambiar_estado(id_proveedor, True, db, administrador)
