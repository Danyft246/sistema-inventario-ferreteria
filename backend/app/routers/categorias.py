from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database.session import obtener_sesion
from app.dependencies import obtener_usuario_actual, requerir_administrador
from app.models.categoria import Categoria
from app.models.productos import Producto
from app.models.usuarios import Usuario
from app.schemas.categoria import CategoriaActualizar, CategoriaCrear, CategoriaRespuesta
from app.services.auditoria import registrar_auditoria
from app.security.permisos import Accion, permisos_para

router = APIRouter(prefix="/api/categorias", tags=["Categorías"])


@router.get("", response_model=list[CategoriaRespuesta])
def listar_categorias(db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> list[Categoria]:
    consulta = select(Categoria).order_by(Categoria.nombre)
    if not permisos_para(usuario.rol).permite(Accion.ADMINISTRAR):
        consulta = consulta.where(Categoria.activo.is_(True))
    return list(db.scalars(consulta).all())


@router.get("/{id_categoria}", response_model=CategoriaRespuesta)
def obtener_categoria(id_categoria: int, db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> Categoria:
    categoria = db.get(Categoria, id_categoria)
    if categoria is None or (not categoria.activo and not permisos_para(usuario.rol).permite(Accion.ADMINISTRAR)):
        raise HTTPException(status_code=404, detail="Categoría no encontrada.")
    return categoria


@router.post("", response_model=CategoriaRespuesta, status_code=201)
def crear_categoria(datos: CategoriaCrear, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Categoria:
    categoria = Categoria(nombre=datos.nombre.strip(), descripcion=datos.descripcion.strip() if datos.descripcion else None)
    db.add(categoria)
    try:
        db.flush()
        registrar_auditoria(db, administrador, "CREAR", "CATEGORIA", categoria.id_categoria, f"Categoría creada: {categoria.nombre}")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="La categoría ya existe.")
    db.refresh(categoria)
    return categoria


@router.put("/{id_categoria}", response_model=CategoriaRespuesta)
def actualizar_categoria(id_categoria: int, datos: CategoriaActualizar, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Categoria:
    categoria = db.get(Categoria, id_categoria)
    if categoria is None:
        raise HTTPException(status_code=404, detail="Categoría no encontrada.")
    categoria.nombre = datos.nombre.strip()
    categoria.descripcion = datos.descripcion.strip() if datos.descripcion else None
    try:
        registrar_auditoria(db, administrador, "EDITAR", "CATEGORIA", categoria.id_categoria, f"Categoría editada: {categoria.nombre}")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="La categoría ya existe.")
    db.refresh(categoria)
    return categoria


@router.patch("/{id_categoria}/desactivar", response_model=CategoriaRespuesta)
def desactivar_categoria(id_categoria: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Categoria:
    categoria = db.get(Categoria, id_categoria)
    if categoria is None:
        raise HTTPException(status_code=404, detail="Categoría no encontrada.")
    productos_activos = db.scalar(select(func.count()).select_from(Producto).where(Producto.id_categoria == id_categoria, Producto.activo.is_(True)))
    if productos_activos:
        raise HTTPException(status_code=409, detail="No se puede desactivar: tiene productos activos.")
    categoria.activo = False
    registrar_auditoria(db, administrador, "DESACTIVAR", "CATEGORIA", categoria.id_categoria, f"Categoría desactivada: {categoria.nombre}")
    db.commit()
    db.refresh(categoria)
    return categoria


@router.patch("/{id_categoria}/activar", response_model=CategoriaRespuesta)
def activar_categoria(id_categoria: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Categoria:
    categoria = db.get(Categoria, id_categoria)
    if categoria is None:
        raise HTTPException(status_code=404, detail="Categoría no encontrada.")
    categoria.activo = True
    registrar_auditoria(db, administrador, "ACTIVAR", "CATEGORIA", categoria.id_categoria, f"Categoría activada: {categoria.nombre}")
    db.commit()
    db.refresh(categoria)
    return categoria
