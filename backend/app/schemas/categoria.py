from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

class CategoriaCrear(BaseModel):
    nombre: str = Field(min_length=2, max_length=100)
    descripcion: str | None = Field(default=None, max_length=255)

class CategoriaRespuesta(BaseModel):
    id_categoria: int
    nombre: str
    descripcion: str | None
    activo: bool
    fecha_creacion: datetime

    model_config = ConfigDict(from_attributes=True)

class CategoriaActualizar(BaseModel):
    nombre: str = Field(min_length=2, max_length=100)
    descripcion: str | None = Field(default=None, max_length=255)