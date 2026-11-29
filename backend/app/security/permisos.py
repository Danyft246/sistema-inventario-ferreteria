"""Políticas por rol usadas por la API y los servicios."""
from abc import ABC, abstractmethod
from enum import Enum

from app.models.usuarios import RolUsuario


class Accion(str, Enum):
    ADMINISTRAR = "administrar"
    REGISTRAR_MOVIMIENTO = "registrar_movimiento"
    AJUSTAR_STOCK = "ajustar_stock"
    CAMBIAR_CLAVE_PROPIA = "cambiar_clave_propia"


class PermisosRol(ABC):
    @abstractmethod
    def permite(self, accion: Accion) -> bool:
        """Cada rol decide qué acciones puede ejecutar."""


class PermisosAdministrador(PermisosRol):
    def permite(self, accion: Accion) -> bool:
        return accion in Accion


class PermisosEncargado(PermisosRol):
    def permite(self, accion: Accion) -> bool:
        return accion == Accion.REGISTRAR_MOVIMIENTO


def permisos_para(rol: RolUsuario) -> PermisosRol:
    if rol == RolUsuario.ADMINISTRADOR:
        return PermisosAdministrador()
    if rol == RolUsuario.ENCARGADO_INVENTARIO:
        return PermisosEncargado()
    raise ValueError("Rol desconocido.")
