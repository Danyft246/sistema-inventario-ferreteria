from app.routers.auditoria import router as auditoria_router
from app.routers.auth import router as auth_router
from app.routers.categorias import router as categorias_router
from app.routers.movimientos import router as movimientos_router
from app.routers.productos import router as productos_router
from app.routers.proveedores import router as proveedores_router
from app.routers.usuarios import router as usuarios_router

__all__ = [
    "auditoria_router",
    "auth_router",
    "categorias_router",
    "movimientos_router",
    "productos_router",
    "proveedores_router",
    "usuarios_router",
]
