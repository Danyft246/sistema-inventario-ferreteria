from pydantic import BaseModel, Field

from app.schemas.usuarios import UsuarioRespuesta


class InicioSesion(BaseModel):
    nombre_usuario: str = Field(min_length=1, max_length=50)
    contrasena: str = Field(min_length=1, max_length=128)


class SesionRespuesta(BaseModel):
    token: str
    tipo: str = "bearer"
    usuario: UsuarioRespuesta
