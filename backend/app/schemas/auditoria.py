from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AuditoriaRespuesta(BaseModel):
    id_auditoria: int
    id_usuario: int
    accion: str
    entidad: str
    id_entidad: int | None
    detalle: str | None
    fecha_hora: datetime

    model_config = ConfigDict(from_attributes=True)
