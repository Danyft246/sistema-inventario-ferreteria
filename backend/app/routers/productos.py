from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database.session import obtener_sesion
from app.dependencies import obtener_usuario_actual, requerir_administrador
from app.models.categoria import Categoria
from app.models.productos import Producto
from app.models.usuarios import Usuario
from app.schemas.productos import ProductoActualizar, ProductoCrear, ProductoRespuesta
from app.services.auditoria import registrar_auditoria
from app.security.permisos import Accion, permisos_para

router = APIRouter(prefix="/api/productos", tags=["Productos"])


@router.get("", response_model=list[ProductoRespuesta])
def listar_productos(db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> list[Producto]:
    consulta = select(Producto).order_by(Producto.nombre)
    if not permisos_para(usuario.rol).permite(Accion.ADMINISTRAR):
        consulta = consulta.where(Producto.activo.is_(True))
    return list(db.scalars(consulta).all())


@router.get("/{id_producto}", response_model=ProductoRespuesta)
def obtener_producto(id_producto: int, db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> Producto:
    producto = db.get(Producto, id_producto)
    if producto is None or (not producto.activo and not permisos_para(usuario.rol).permite(Accion.ADMINISTRAR)):
        raise HTTPException(status_code=404, detail="Producto no encontrado.")
    return producto


def validar_categoria_activa(db: Session, id_categoria: int) -> Categoria:
    categoria = db.get(Categoria, id_categoria)
    if categoria is None:
        raise HTTPException(status_code=404, detail="La categoría no existe.")
    if not categoria.activo:
        raise HTTPException(status_code=400, detail="La categoría está inactiva.")
    return categoria


@router.post("", response_model=ProductoRespuesta, status_code=201)
def crear_producto(datos: ProductoCrear, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Producto:
    validar_categoria_activa(db, datos.id_categoria)
    producto = Producto(codigo=datos.codigo.strip(), nombre=datos.nombre.strip(), descripcion=datos.descripcion.strip() if datos.descripcion else None, id_categoria=datos.id_categoria, unidad_medida=datos.unidad_medida.strip(), stock_minimo=datos.stock_minimo)
    db.add(producto)
    try:
        db.flush()
        registrar_auditoria(db, administrador, "CREAR", "PRODUCTO", producto.id_producto, f"Producto creado: {producto.codigo} - {producto.nombre}")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="El código ya está registrado.")
    db.refresh(producto)
    return producto


@router.put("/{id_producto}", response_model=ProductoRespuesta)
def actualizar_producto(id_producto: int, datos: ProductoActualizar, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Producto:
    producto = db.get(Producto, id_producto)
    if producto is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")
    validar_categoria_activa(db, datos.id_categoria)
    producto.codigo = datos.codigo.strip()
    producto.nombre = datos.nombre.strip()
    producto.descripcion = datos.descripcion.strip() if datos.descripcion else None
    producto.id_categoria = datos.id_categoria
    producto.unidad_medida = datos.unidad_medida.strip()
    producto.stock_minimo = datos.stock_minimo
    try:
        registrar_auditoria(db, administrador, "EDITAR", "PRODUCTO", producto.id_producto, f"Producto editado: {producto.codigo} - {producto.nombre}")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="El código ya está registrado.")
    db.refresh(producto)
    return producto


@router.patch("/{id_producto}/desactivar", response_model=ProductoRespuesta)
def desactivar_producto(id_producto: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Producto:
    producto = db.get(Producto, id_producto)
    if producto is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")
    producto.activo = False
    registrar_auditoria(db, administrador, "DESACTIVAR", "PRODUCTO", producto.id_producto, f"Producto desactivado: {producto.codigo}")
    db.commit()
    db.refresh(producto)
    return producto


@router.patch("/{id_producto}/activar", response_model=ProductoRespuesta)
def activar_producto(id_producto: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Producto:
    producto = db.get(Producto, id_producto)
    if producto is None:
        raise HTTPException(status_code=404, detail="Producto no encontrado.")
    validar_categoria_activa(db, producto.id_categoria)
    producto.activo = True
    registrar_auditoria(db, administrador, "ACTIVAR", "PRODUCTO", producto.id_producto, f"Producto activado: {producto.codigo}")
    db.commit()
    db.refresh(producto)
    return producto
