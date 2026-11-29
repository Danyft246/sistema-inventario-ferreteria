from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database.session import obtener_sesion
from app.dependencies import obtener_usuario_actual, requerir_administrador
from app.models.usuarios import RolUsuario, Usuario
from app.schemas.usuarios import CambioContrasena, RestablecerContrasena, UsuarioCrear, UsuarioRespuesta
from app.security.contrasenas import generar_hash_contrasena, verificar_contrasena
from app.services.auditoria import registrar_auditoria
from app.security.permisos import Accion, permisos_para

router = APIRouter(prefix="/api/usuarios", tags=["Usuarios"])


@router.get("", response_model=list[UsuarioRespuesta])
def listar_usuarios(db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> list[Usuario]:
    return list(db.scalars(select(Usuario).order_by(Usuario.nombre_completo)).all())


@router.get("/me", response_model=UsuarioRespuesta)
def ver_mi_perfil(usuario: Usuario = Depends(obtener_usuario_actual)) -> Usuario:
    return usuario


@router.post("", response_model=UsuarioRespuesta, status_code=201)
def crear_empleado(datos: UsuarioCrear, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Usuario:
    empleado = Usuario(nombre_usuario=datos.nombre_usuario.strip(), nombre_completo=datos.nombre_completo.strip(), contrasena_hash=generar_hash_contrasena(datos.contrasena), rol=RolUsuario.ENCARGADO_INVENTARIO)
    db.add(empleado)
    try:
        db.flush()
        registrar_auditoria(db, administrador, "CREAR", "USUARIO", empleado.id_usuario, f"Cuenta creada: {empleado.nombre_usuario}")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="El nombre de usuario ya existe.")
    db.refresh(empleado)
    return empleado


def obtener_empleado(db: Session, id_usuario: int) -> Usuario:
    usuario = db.get(Usuario, id_usuario)
    if usuario is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")
    if usuario.rol == RolUsuario.ADMINISTRADOR:
        raise HTTPException(status_code=400, detail="La cuenta administrativa no se gestiona desde esta acción.")
    return usuario


@router.patch("/{id_usuario}/desactivar", response_model=UsuarioRespuesta)
def desactivar_empleado(id_usuario: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Usuario:
    empleado = obtener_empleado(db, id_usuario)
    empleado.activo = False
    registrar_auditoria(db, administrador, "DESACTIVAR", "USUARIO", empleado.id_usuario, f"Cuenta desactivada: {empleado.nombre_usuario}")
    db.commit()
    db.refresh(empleado)
    return empleado


@router.patch("/{id_usuario}/activar", response_model=UsuarioRespuesta)
def activar_empleado(id_usuario: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Usuario:
    empleado = obtener_empleado(db, id_usuario)
    empleado.activo = True
    registrar_auditoria(db, administrador, "ACTIVAR", "USUARIO", empleado.id_usuario, f"Cuenta activada: {empleado.nombre_usuario}")
    db.commit()
    db.refresh(empleado)
    return empleado


@router.patch("/{id_usuario}/restablecer-contrasena", status_code=204)
def restablecer_contrasena(id_usuario: int, datos: RestablecerContrasena, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> None:
    empleado = obtener_empleado(db, id_usuario)
    empleado.contrasena_hash = generar_hash_contrasena(datos.contrasena_nueva)
    registrar_auditoria(db, administrador, "CAMBIAR_CONTRASENA", "USUARIO", empleado.id_usuario, f"Contraseña restablecida: {empleado.nombre_usuario}")
    db.commit()


@router.patch("/me/contrasena", status_code=204)
def cambiar_mi_contrasena(datos: CambioContrasena, db: Session = Depends(obtener_sesion), usuario: Usuario = Depends(obtener_usuario_actual)) -> None:
    if not permisos_para(usuario.rol).permite(Accion.CAMBIAR_CLAVE_PROPIA):
        raise HTTPException(status_code=403, detail="Solo el administrador puede cambiar contraseñas.")
    if not verificar_contrasena(datos.contrasena_actual, usuario.contrasena_hash):
        raise HTTPException(status_code=400, detail="La contraseña actual no es correcta.")
    usuario.contrasena_hash = generar_hash_contrasena(datos.contrasena_nueva)
    registrar_auditoria(db, usuario, "CAMBIAR_CONTRASENA_PROPIA", "USUARIO", usuario.id_usuario, "Cambio de contraseña propia")
    db.commit()
