from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ProductoCrear(BaseModel):
    codigo: str = Field(min_length=1, max_length=50)
    nombre: str = Field(min_length=2, max_length=150)
    descripcion: str | None = Field(default=None, max_length=255)
    id_categoria: int = Field(gt=0)
    unidad_medida: str = Field(min_length=1, max_length=30)
    stock_minimo: int = Field(ge=0)


class ProductoActualizar(BaseModel):
    codigo: str = Field(min_length=1, max_length=50)
    nombre: str = Field(min_length=2, max_length=150)
    descripcion: str | None = Field(default=None, max_length=255)
    id_categoria: int = Field(gt=0)
    unidad_medida: str = Field(min_length=1, max_length=30)
    stock_minimo: int = Field(ge=0)


class ProductoRespuesta(BaseModel):
    id_producto: int
    codigo: str
    nombre: str
    descripcion: str | None
    id_categoria: int
    unidad_medida: str
    stock_actual: int
    stock_minimo: int
    activo: bool
    estado_stock: str
    fecha_creacion: datetime

    model_config = ConfigDict(from_attributes=True)
