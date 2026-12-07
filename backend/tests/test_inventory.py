import os
import secrets
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url


class InventoryIntegrationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        original = os.environ.get("DATABASE_URL")
        base_url = make_url(original or "postgresql+psycopg://inventory:inventory_local@127.0.0.1:55432/inventory")
        if base_url.drivername == "postgresql":
            base_url = base_url.set(drivername="postgresql+psycopg")
        schema = "test_inventory_" + uuid4().hex
        control = create_engine(base_url, isolation_level="AUTOCOMMIT")
        with control.connect() as connection:
            connection.execute(text(f"CREATE SCHEMA {schema}"))
        cls.addClassCleanup(control.dispose)

        def drop_schema():
            with control.connect() as connection:
                connection.execute(text(f"DROP SCHEMA {schema} CASCADE"))

        cls.addClassCleanup(drop_schema)
        if original is None:
            cls.addClassCleanup(os.environ.pop, "DATABASE_URL", None)
        else:
            cls.addClassCleanup(os.environ.__setitem__, "DATABASE_URL", original)
        os.environ["DATABASE_URL"] = base_url.update_query_dict(
            {"options": f"-csearch_path={schema}"}
        ).render_as_string(hide_password=False)

        from app.bootstrap import create_admin
        from app.db import engine
        from app.main import app

        cls.addClassCleanup(engine.dispose)
        config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
        command.upgrade(config, "head")
        cls.app = app
        cls.client = cls.enterClassContext(TestClient(app))
        cls.admin_password = secrets.token_urlsafe(18)
        cls.employee_password = secrets.token_urlsafe(18)
        create_admin("Ana", "Soto", "admin", cls.admin_password)

    def call(self, method, path, *, status=200, token=None, **kwargs):
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        response = self.client.request(method, "/api/v1" + path, headers=headers, **kwargs)
        self.assertEqual(response.status_code, status, response.text)
        return response.json() if response.content else None

    def login(self, username, password):
        return self.call("POST", "/sesion/login", json={"username": username, "password": password})["token"]

    def test_inventory_from_two_roles(self):
        admin = self.login("ADMIN", self.admin_password)
        employee = self.call("POST", "/empleados", token=admin, status=201, json={
            "first_name": "Luis", "last_name": "Vega", "username": "luis",
            "password": self.employee_password, "confirmation": self.employee_password,
        })
        worker = self.login("luis", self.employee_password)

        category = self.call("POST", "/categorias", token=admin, status=201, json={"name": "Cableado"})
        units = self.call("GET", "/unidades-medida", token=admin)
        meter = next(item for item in units if item["name"] == "Metro")
        piece = next(item for item in units if item["name"] == "Pieza")
        product = self.call("POST", "/productos", token=admin, status=201, json={
            "name": "Cable eléctrico", "category_id": category["id"], "unit_id": meter["id"],
            "stock_minimum": 2, "initial_stock": 5, "price": 4.5,
        })
        self.call("POST", "/productos", token=admin, status=422, json={
            "name": "Martillo", "category_id": category["id"], "unit_id": piece["id"],
            "stock_minimum": 1, "initial_stock": 0.5,
        })
        self.call("POST", "/categorias", token=worker, status=403, json={"name": "Bloqueada"})
        self.call("GET", "/auditoria", token=worker, status=403)
        self.call("PATCH", f"/categorias/{category['id']}", token=admin, status=409, json={
            "active": False, "version": category["version"],
        })

        supplier = self.call("POST", "/proveedores", token=admin, status=201, json={
            "name": "Distribuidor de la prueba", "ruc": "12345678901",
        })
        self.call("POST", "/proveedores", token=admin, status=409, json={
            "name": "Proveedor repetido", "ruc": supplier["ruc"],
        })
        common = {"product_id": product["id"], "category_id": category["id"]}
        self.call("POST", "/movimientos", token=worker, status=422, json={**common, "kind": "entrada", "quantity": 1})
        self.call("POST", "/movimientos", token=worker, status=201, json={
            **common, "kind": "entrada", "quantity": 0.5, "supplier_id": supplier["id"],
        })
        self.call("POST", "/movimientos", token=worker, status=201, json={
            **common, "kind": "ajuste", "direction": "sumar", "quantity": 0.5, "reason": "Corrección de inventario",
        })

        def concurrent_exit():
            with TestClient(self.app) as client:
                response = client.post("/api/v1/movimientos", headers={"Authorization": f"Bearer {worker}"}, json={
                    **common, "kind": "salida", "quantity": 5,
                })
                return response.status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            first_exit = pool.submit(concurrent_exit)
            second_exit = pool.submit(concurrent_exit)
            outcomes = sorted([first_exit.result(), second_exit.result()])
        self.assertEqual(outcomes, [201, 409])
        visible = self.call("GET", "/movimientos", token=worker)
        self.assertEqual(visible["total"], 3)
        self.assertTrue(all(row["actor_id"] == employee["id"] for row in visible["items"]))
        all_moves = self.call("GET", "/movimientos", token=admin)
        opening = next(row for row in all_moves["items"] if row["opening"])
        self.call("GET", f"/movimientos/{opening['id']}", token=worker, status=404)
        updated = self.call("PATCH", f"/productos/{product['id']}", token=admin, json={
            "version": product["version"], "stock_minimum": 1,
        })
        self.assertEqual(float(updated["stock"]), 1)
        stale = self.call("PATCH", f"/productos/{product['id']}", token=admin, status=409, json={
            "version": product["version"], "price": 4.7,
        })
        self.assertEqual(stale["detail"]["code"], "edit_conflict")
        self.call("PATCH", f"/productos/{product['id']}", token=admin, status=409, json={
            "version": updated["version"], "active": False,
        })
        self.call("POST", "/movimientos", token=worker, status=201, json={
            **common, "kind": "ajuste", "direction": "restar", "quantity": 1, "reason": "Rotura o golpe",
        })
        losses = self.call("GET", f"/movimientos?losses=true&product_id={product['id']}", token=admin)
        self.assertEqual(losses["total"], 1)
        self.assertEqual(float(losses["quantity_total"]), 1.0)
        self.call("PATCH", f"/productos/{product['id']}", token=admin, json={
            "version": updated["version"], "active": False,
        })
        self.call("PATCH", f"/categorias/{category['id']}", token=admin, json={
            "version": category["version"], "active": False,
        })
        events = self.call("GET", "/auditoria", token=admin)
        self.assertTrue(any("stock_minimum" in row["changes"] for row in events["items"]))

        current_password = secrets.token_urlsafe(18)
        self.call("POST", f"/empleados/{employee['id']}/restablecer-contrasena", token=admin, status=204, json={
            "password": current_password, "confirmation": current_password,
        })
        self.call("GET", "/sesion", token=worker, status=401)
        worker = self.login("luis", current_password)
        self.call("PATCH", f"/empleados/{employee['id']}", token=admin, json={
            "version": employee["version"], "active": False,
        })
        inactive = self.call("GET", "/sesion", token=worker, status=401)
        self.assertEqual(inactive["detail"]["code"], "account_inactive")

        profile = self.call("GET", "/perfil", token=admin)
        self.call("PATCH", "/perfil", token=admin, json={
            "version": profile["version"], "first_name": "Ana María", "last_name": profile["last_name"],
        })
        new_admin_password = secrets.token_urlsafe(18)
        refresh = self.call("POST", "/perfil/cambiar-contrasena", token=admin, json={
            "current_password": self.admin_password, "password": new_admin_password, "confirmation": new_admin_password,
        })
        self.call("GET", "/sesion", token=admin, status=401)
        self.assertEqual(self.call("GET", "/sesion", token=refresh["token"])["first_name"], "Ana María")

