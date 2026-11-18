from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ProveedorCrear(BaseModel):
    nombre: str = Field(min_length=2, max_length=150)
    correo: EmailStr | None = None
    telefono: str | None = Field(default=None, max_length=30)


class ProveedorActualizar(ProveedorCrear):
    pass


class ProveedorRespuesta(BaseModel):
    id_proveedor: int
    nombre: str
    correo: str | None
    telefono: str | None
    activo: bool
    fecha_creacion: datetime

    model_config = ConfigDict(from_attributes=True)
