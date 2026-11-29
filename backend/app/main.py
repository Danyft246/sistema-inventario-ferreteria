from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.services.errores import ReglaNegocioError

from app.database.init_db import inicializar_base_datos
from app.routers import auditoria_router, auth_router, categorias_router, movimientos_router, productos_router, proveedores_router, usuarios_router


@asynccontextmanager
async def ciclo_de_vida(app: FastAPI):
    inicializar_base_datos()
    yield


app = FastAPI(
    title="API del Sistema de Inventario",
    description="Backend local para la gestión del inventario de la ferretería.",
    version="0.2.0",
    lifespan=ciclo_de_vida,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200", "http://127.0.0.1:4200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(categorias_router)
app.include_router(productos_router)
app.include_router(usuarios_router)
app.include_router(movimientos_router)
app.include_router(proveedores_router)
app.include_router(auditoria_router)


@app.exception_handler(ReglaNegocioError)
async def manejar_regla_negocio(request, error: ReglaNegocioError):
    return JSONResponse(status_code=error.codigo, content={"detail": str(error)})


@app.get("/api/health", tags=["Sistema"])
def comprobar_estado() -> dict[str, str]:
    return {"estado": "ok"}
