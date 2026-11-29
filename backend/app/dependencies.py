from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import obtener_sesion
from app.models.sesiones import SesionActiva
from app.models.usuarios import Usuario
from app.security.contrasenas import generar_hash_token
from app.security.permisos import Accion, permisos_para


seguridad_bearer = HTTPBearer(auto_error=False)


def obtener_usuario_actual(
    credenciales: HTTPAuthorizationCredentials | None = Depends(seguridad_bearer),
    db: Session = Depends(obtener_sesion),
) -> Usuario:
    if credenciales is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Debe iniciar sesión.",
        )

    token_hash = generar_hash_token(credenciales.credentials)
    sesion = db.scalar(
        select(SesionActiva).where(
            SesionActiva.token_hash == token_hash,
            SesionActiva.activa.is_(True),
        )
    )
    if sesion is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión no es válida o ya fue cerrada.",
        )

    usuario = db.get(Usuario, sesion.id_usuario)
    if usuario is None or not usuario.activo:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La cuenta no está disponible.",
        )
    return usuario


def requerir_administrador(
    usuario: Usuario = Depends(obtener_usuario_actual),
) -> Usuario:
    if not permisos_para(usuario.rol).permite(Accion.ADMINISTRAR):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta acción requiere permisos de administrador.",
        )
    return usuario
