from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.usuarios import RolUsuario


class UsuarioCrear(BaseModel):
    nombre_usuario: str = Field(min_length=3, max_length=50)
    nombre_completo: str = Field(min_length=3, max_length=150)
    contrasena: str = Field(min_length=8, max_length=128)


class UsuarioRespuesta(BaseModel):
    id_usuario: int
    nombre_usuario: str
    nombre_completo: str
    rol: RolUsuario
    activo: bool
    fecha_creacion: datetime

    model_config = ConfigDict(from_attributes=True)


class CambioContrasena(BaseModel):
    contrasena_actual: str = Field(min_length=1, max_length=128)
    contrasena_nueva: str = Field(min_length=8, max_length=128)


class RestablecerContrasena(BaseModel):
    contrasena_nueva: str = Field(min_length=8, max_length=128)
