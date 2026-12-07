"""Launch the browser test against an isolated PostgreSQL schema."""
import os
import secrets
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib import request
from uuid import uuid4

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

BACKEND = Path(__file__).resolve().parents[1]
FRONTEND = BACKEND.parent / "frontend"


def port():
    with socket.socket() as connection:
        connection.bind(("127.0.0.1", 0))
        return connection.getsockname()[1]


def wait_http(url, process):
    for _ in range(90):
        if process.poll() is not None:
            raise RuntimeError(f"El servicio se cerró con código {process.returncode}.")
        try:
            with request.urlopen(url, timeout=1) as response:
                if response.status == 200:
                    return
        except OSError:
            time.sleep(0.5)
    raise RuntimeError(f"El servicio todavía no responde en {url}.")


def main():
    base = make_url(os.getenv("DATABASE_URL", "postgresql+psycopg://inventory:inventory_local@127.0.0.1:55432/inventory"))
    if base.drivername == "postgresql":
        base = base.set(drivername="postgresql+psycopg")
    schema = "test_browser_" + uuid4().hex
    engine = create_engine(base, isolation_level="AUTOCOMMIT")
    with engine.connect() as connection:
        connection.execute(text(f"CREATE SCHEMA {schema}"))
    api, ui = port(), port()
    password = secrets.token_urlsafe(20)
    env = os.environ | {
        "DATABASE_URL": base.update_query_dict({"options": f"-csearch_path={schema}"}).render_as_string(hide_password=False),
        "INVENTORY_TEST_ADMIN_PASSWORD": password,
        "INVENTORY_TEST_URL": f"http://127.0.0.1:{ui}",
    }
    proxy = FRONTEND / ".angular" / f"proxy-{schema}.json"
    proxy.parent.mkdir(exist_ok=True)
    proxy.write_text(f'{{"/api":{{"target":"http://127.0.0.1:{api}","changeOrigin":true}}}}', encoding="utf-8")
    services = []
    try:
        subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=BACKEND, env=env, check=True)
        subprocess.run([sys.executable, "-c",
            "import os; from app.bootstrap import create_admin; create_admin('Ana', 'Soto', 'admin', os.environ['INVENTORY_TEST_ADMIN_PASSWORD'])"],
            cwd=BACKEND, env=env, check=True)
        services.append(subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(api)],
                                         cwd=BACKEND, env=env, stdout=subprocess.DEVNULL))
        wait_http(f"http://127.0.0.1:{api}/salud", services[0])
        services.append(subprocess.Popen(["node", str(FRONTEND / "node_modules/@angular/cli/bin/ng.js"),
                                         "serve", "--host", "127.0.0.1", "--port", str(ui), "--proxy-config", str(proxy)],
                                        cwd=FRONTEND, env=env, stdout=subprocess.DEVNULL))
        wait_http(env["INVENTORY_TEST_URL"], services[1])
        subprocess.run(["node", "tests/browser-smoke.mjs"], cwd=FRONTEND, env=env, check=True)
    finally:
        for process in reversed(services):
            process.terminate()
            process.wait(timeout=10)
        proxy.unlink(missing_ok=True)
        with engine.connect() as connection:
            connection.execute(text(f"DROP SCHEMA {schema} CASCADE"))
        engine.dispose()


if __name__ == "__main__":
    main()

