# Sistema de inventario

## Organización del backend

| Ubicación | Responsabilidad |
|---|---|
| `app/main.py` | Carga FastAPI y registra las rutas. |
| `app/api/` | Recibe las solicitudes de cuentas, catálogo y movimientos, y prepara sus respuestas. |
| `app/core/` | Comprueba las sesiones y los permisos. |
| `app/models/` y `app/schemas/` | Definen las tablas y validan los datos que recibe la API. |
| `app/services/` | Aplica las reglas de movimientos y cantidades. También concentra consultas, guardado y auditoría comunes. |
| `app/db.py` y `app/bootstrap.py` | Configuran PostgreSQL y permiten crear la cuenta inicial de administrador. |

## Ejecutar en Windows

Desde la carpeta `backend` en PowerShell:

```powershell
docker compose up -d --wait
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.bootstrap
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Ejecuta `app.bootstrap` una vez por base de datos. Pide los datos y la contraseña del único administrador por consola. Si la cuenta se configuró durante la instalación local, utiliza la credencial de `.admin-local`. Este archivo queda excluido de Git.

La API queda en `http://localhost:8000` y la documentación en `http://localhost:8000/docs`. En otra terminal, desde `frontend`, ejecuta:

```powershell
npm.cmd ci
npm.cmd start
```

Abre `http://localhost:4201`. Angular envía las llamadas de desarrollo al backend por el proxy local. PostgreSQL conserva la información en el volumen `inventory_data` aunque se reinicie el contenedor.

La conexión local predeterminada usa el puerto `55432`. Para otra conexión, define `DATABASE_URL` en el entorno de PowerShell antes de ejecutar Alembic o FastAPI. Si cambias `POSTGRES_PASSWORD` al crear el contenedor, usa la misma contraseña en la URL de conexión.

## Verificar

Con PostgreSQL en marcha, desde `backend`:

```powershell
.\.venv\Scripts\python.exe -m alembic check
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe tests/run_browser.py
```

La última prueba utiliza Microsoft Edge y las dependencias npm ya instaladas. Las pruebas crean esquemas temporales y los eliminan al terminar. En `frontend`, ejecuta `npm.cmd run build` para verificar la compilación de Angular.

## Publicar en Render

1. Crea una instancia administrada de PostgreSQL.
2. Configura el servicio de FastAPI con directorio raíz `backend`, el comando de compilación `pip install -r requirements.txt` y el comando de inicio `python -m alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Configura `DATABASE_URL` con la conexión interna de Render y `FRONTEND_ORIGINS` con el origen HTTPS exacto de Angular.
3. Configura un sitio estático con directorio raíz `frontend`, compilación `npm ci && npm run build` y directorio de publicación `dist/frontend/browser`. Establece la URL pública de FastAPI, terminada en `/api/v1`, en `src/environments/environment.production.ts` antes de compilar. Añade una regla de reescritura de `/*` a `/index.html` para las rutas de Angular.
4. Ejecuta el comando de inicialización de la cuenta con la conexión de la demo y verifica el enlace desde otro dispositivo.

## Ejemplos de POO

| Pilar | Ejemplo |
|---|---|
| Encapsulación | En [movements.py](app/services/movements.py), `MovementService._apply` valida la cantidad, calcula el saldo y prepara el historial. |
| Abstracción | En [quantities.py](app/services/quantities.py), `QuantityRule` declara la operación `validate`. El servicio llama a ese método para validar una cantidad. |
| Herencia | En [base.py](app/models/base.py), `EditableRecord` hereda de `Record`. Los modelos del [catálogo](app/models/catalog.py) como `Category` heredan los campos de identidad, fecha, versión y estado. |
| Polimorfismo | En [quantities.py](app/services/quantities.py), `WholeQuantity` y `FractionalQuantity` implementan `validate` de forma distinta. La unidad del producto determina qué implementación se usa. |
