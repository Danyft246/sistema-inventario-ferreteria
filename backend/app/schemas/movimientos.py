from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.movimientos import TipoMovimiento


class MovimientoCrear(BaseModel):
    id_producto: int = Field(gt=0)
    cantidad: int = Field(gt=0)
    motivo: str | None = Field(default=None, max_length=255)


class AjusteCrear(BaseModel):
    id_producto: int = Field(gt=0)
    stock_nuevo: int = Field(ge=0)
    motivo: str = Field(min_length=3, max_length=255)


class MovimientoRespuesta(BaseModel):
    id_movimiento: int
    id_producto: int
    id_usuario: int
    tipo: TipoMovimiento
    cantidad: int
    stock_anterior: int
    stock_posterior: int
    motivo: str | None
    fecha_hora: datetime

    model_config = ConfigDict(from_attributes=True)
