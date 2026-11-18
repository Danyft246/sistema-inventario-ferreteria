from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.database.session import obtener_sesion
from app.dependencies import seguridad_bearer
from app.models.sesiones import SesionActiva
from app.models.usuarios import Usuario
from app.schemas.auth import InicioSesion, SesionRespuesta
from app.security.contrasenas import generar_hash_token, generar_token, verificar_contrasena

router = APIRouter(prefix="/api/auth", tags=["Autenticación"])


@router.post("/iniciar-sesion", response_model=SesionRespuesta)
def iniciar_sesion(datos: InicioSesion, db: Session = Depends(obtener_sesion)) -> SesionRespuesta:
    usuario = db.scalar(select(Usuario).where(Usuario.nombre_usuario == datos.nombre_usuario.strip()))
    if usuario is None or not verificar_contrasena(datos.contrasena, usuario.contrasena_hash):
        raise HTTPException(status_code=401, detail="Usuario o contraseña incorrectos.")
    if not usuario.activo:
        raise HTTPException(status_code=403, detail="La cuenta está desactivada.")

    db.execute(update(SesionActiva).where(SesionActiva.activa.is_(True)).values(activa=False))
    token = generar_token()
    db.add(SesionActiva(id_usuario=usuario.id_usuario, token_hash=generar_hash_token(token)))
    db.commit()
    return SesionRespuesta(token=token, usuario=usuario)


@router.post("/cerrar-sesion", status_code=204)
def cerrar_sesion(
    credenciales: HTTPAuthorizationCredentials | None = Depends(seguridad_bearer),
    db: Session = Depends(obtener_sesion),
) -> None:
    if credenciales is None:
        raise HTTPException(status_code=401, detail="Debe iniciar sesión.")
    sesion = db.scalar(select(SesionActiva).where(SesionActiva.token_hash == generar_hash_token(credenciales.credentials), SesionActiva.activa.is_(True)))
    if sesion is None:
        raise HTTPException(status_code=401, detail="La sesión no es válida.")
    sesion.activa = False
    db.commit()
