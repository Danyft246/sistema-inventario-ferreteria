from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import obtener_sesion
from app.dependencies import requerir_administrador
from app.models.auditoria import Auditoria
from app.models.usuarios import Usuario
from app.schemas.auditoria import AuditoriaRespuesta

router = APIRouter(prefix="/api/auditoria", tags=["Auditoría"])


@router.get("", response_model=list[AuditoriaRespuesta])
def listar_auditoria(db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> list[Auditoria]:
    return list(db.scalars(select(Auditoria).order_by(Auditoria.fecha_hora.desc())).all())


@router.get("/{id_auditoria}", response_model=AuditoriaRespuesta)
def obtener_registro(id_auditoria: int, db: Session = Depends(obtener_sesion), administrador: Usuario = Depends(requerir_administrador)) -> Auditoria:
    registro = db.get(Auditoria, id_auditoria)
    if registro is None:
        raise HTTPException(status_code=404, detail="Registro de auditoría no encontrado.")
    return registro
