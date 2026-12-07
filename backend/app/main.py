import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from .api import accounts, catalog, events

app = FastAPI(title="Sistema de inventario", version="1.0.0")
origins = os.getenv("FRONTEND_ORIGINS", "http://localhost:4201,http://127.0.0.1:4201")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in origins.split(",") if origin.strip()],
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

for router in (accounts.router, catalog.router, events.router):
    app.include_router(router, prefix="/api/v1")


@app.middleware("http")
async def private_api_responses(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/v1/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/salud")
def health():
    return {"status": "ok"}

