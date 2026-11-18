from sqlalchemy.orm import Session

from app.models.auditoria import Auditoria
from app.models.usuarios import Usuario


def registrar_auditoria(
    db: Session,
    usuario: Usuario,
    accion: str,
    entidad: str,
    id_entidad: int | None = None,
    detalle: str | None = None,
) -> Auditoria:
    registro = Auditoria(
        id_usuario=usuario.id_usuario,
        accion=accion,
        entidad=entidad,
        id_entidad=id_entidad,
        detalle=detalle,
    )
    db.add(registro)
    return registro
