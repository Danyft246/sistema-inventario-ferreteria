"""Pruebas aisladas: nunca escriben en data/inventario.db."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select, func
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.database.base import Base
from app.database.session import obtener_sesion
from app.models.productos import Producto
from app.models.movimientos import Movimiento
from app.models.usuarios import Usuario, RolUsuario
from app.security.contrasenas import generar_hash_contrasena
from app.security.permisos import Accion, PermisosRol, permisos_para
from app.services.movimientos import OperacionStock


class BackendPOOTest(unittest.TestCase):
    def setUp(self):
        self.temporal = tempfile.TemporaryDirectory()
        self.engine = create_engine("sqlite:///" + str(Path(self.temporal.name) / "test.db"), connect_args={"check_same_thread": False})
        @event.listens_for(self.engine, "connect")
        def foreign_keys(conn, record):
            conn.execute("PRAGMA foreign_keys=ON")
        Base.metadata.create_all(self.engine)
        self.sesiones = sessionmaker(self.engine, expire_on_commit=False)
        with self.sesiones() as db:
            db.add(Usuario(nombre_usuario="admin", nombre_completo="Administrador", contrasena_hash=generar_hash_contrasena("Admin1234"), rol=RolUsuario.ADMINISTRADOR))
            db.commit()
        def sesion_prueba():
            with self.sesiones() as db:
                yield db
        app.dependency_overrides[obtener_sesion] = sesion_prueba
        # No se ejecuta el lifespan que inicializa la base real.
        self.client = TestClient(app)
        self.admin = self.login("admin", "Admin1234")
        self.cat = self.post("/api/categorias", {"nombre": "Herramientas"}, 201)["id_categoria"]
        self.prod = self.post("/api/productos", {"codigo": "P01", "nombre": "Martillo", "id_categoria": self.cat, "unidad_medida": "unidad", "stock_minimo": 2}, 201)["id_producto"]

    def tearDown(self):
        self.client.close()
        app.dependency_overrides.clear()
        self.engine.dispose()
        self.temporal.cleanup()

    def login(self, nombre, clave):
        r = self.client.post("/api/auth/iniciar-sesion", json={"nombre_usuario": nombre, "contrasena": clave})
        self.assertEqual(r.status_code, 200, r.text)
        return {"Authorization": "Bearer " + r.json()["token"]}

    def post(self, ruta, datos, codigo, headers=None):
        r = self.client.post(ruta, json=datos, headers=headers or self.admin)
        self.assertEqual(r.status_code, codigo, r.text)
        return r.json()

    def test_movimientos_y_rollback(self):
        self.post("/api/movimientos/entrada", {"id_producto": self.prod, "cantidad": 10}, 201)
        salida = self.post("/api/movimientos/salida", {"id_producto": self.prod, "cantidad": 3}, 201)
        self.assertEqual((salida["cantidad"], salida["stock_posterior"]), (-3, 7))
        self.post("/api/movimientos/salida", {"id_producto": self.prod, "cantidad": 20}, 409)
        self.post("/api/movimientos/entrada", {"id_producto": self.prod, "cantidad": -1}, 422)
        self.post("/api/movimientos/ajuste", {"id_producto": self.prod, "stock_nuevo": 5, "motivo": "   "}, 400)
        with self.sesiones() as db:
            self.assertEqual(db.get(Producto, self.prod).stock_actual, 7)
            self.assertEqual(db.scalar(select(func.count()).select_from(Movimiento)), 2)
        self.post("/api/movimientos/ajuste", {"id_producto": self.prod, "stock_nuevo": 0, "motivo": "Conteo físico"}, 201)
        audit = self.client.get("/api/auditoria", headers=self.admin).json()
        self.assertTrue(any(a["accion"] == "AJUSTAR_STOCK" for a in audit))

    def test_roles_sesion_y_contrasenas(self):
        empleado = self.post("/api/usuarios", {"nombre_usuario": "empleado", "nombre_completo": "Empleado Prueba", "contrasena": "Empleado123"}, 201)
        encargado = self.login("empleado", "Empleado123")
        self.assertEqual(self.client.get("/api/productos", headers=self.admin).status_code, 401)
        self.assertEqual(self.client.get("/api/auditoria", headers=encargado).status_code, 403)
        self.post("/api/movimientos/entrada", {"id_producto": self.prod, "cantidad": 2}, 201, encargado)
        self.post("/api/movimientos/ajuste", {"id_producto": self.prod, "stock_nuevo": 0, "motivo": "Conteo"}, 403, encargado)
        r = self.client.patch("/api/usuarios/me/contrasena", headers=encargado, json={"contrasena_actual": "Empleado123", "contrasena_nueva": "OtraClave123"})
        self.assertEqual(r.status_code, 403)
        self.admin = self.login("admin", "Admin1234")
        uid = empleado["id_usuario"]
        self.assertEqual(self.client.patch(f"/api/usuarios/{uid}/restablecer-contrasena", headers=self.admin, json={"contrasena_nueva": "OtraClave123"}).status_code, 204)
        self.assertEqual(self.client.patch(f"/api/usuarios/{uid}/desactivar", headers=self.admin).status_code, 200)
        self.assertEqual(self.client.post("/api/auth/iniciar-sesion", json={"nombre_usuario": "empleado", "contrasena": "OtraClave123"}).status_code, 403)
        self.assertEqual(self.client.patch(f"/api/usuarios/{uid}/activar", headers=self.admin).status_code, 200)
        self.login("empleado", "OtraClave123")

    def test_catalogos_y_reactivacion(self):
        self.assertEqual(self.client.patch(f"/api/categorias/{self.cat}/desactivar", headers=self.admin).status_code, 409)
        self.assertEqual(self.client.patch(f"/api/productos/{self.prod}/desactivar", headers=self.admin).status_code, 200)
        self.post("/api/movimientos/entrada", {"id_producto": self.prod, "cantidad": 1}, 400)
        self.assertEqual(self.client.patch(f"/api/categorias/{self.cat}/desactivar", headers=self.admin).status_code, 200)
        self.assertEqual(self.client.patch(f"/api/productos/{self.prod}/activar", headers=self.admin).status_code, 400)
        self.assertEqual(self.client.patch(f"/api/categorias/{self.cat}/activar", headers=self.admin).status_code, 200)
        self.assertEqual(self.client.patch(f"/api/productos/{self.prod}/activar", headers=self.admin).status_code, 200)
        p = self.post("/api/proveedores", {"nombre": "Proveedor", "correo": "correo@example.com", "telefono": "999999999"}, 201)
        for accion in ("desactivar", "activar"):
            self.assertEqual(self.client.patch(f"/api/proveedores/{p['id_proveedor']}/{accion}", headers=self.admin).status_code, 200)
        self.post("/api/categorias", {"nombre": "Herramientas"}, 409)

    def test_abstraccion_y_encapsulamiento(self):
        with self.assertRaises(TypeError):
            PermisosRol()
        with self.assertRaises(TypeError):
            OperacionStock(1)
        producto = Producto(activo=True)
        with self.assertRaises(AttributeError):
            producto.stock_actual = -10
        producto.registrar_entrada(4)
        self.assertEqual(producto.stock_actual, 4)
        self.assertTrue(permisos_para(RolUsuario.ADMINISTRADOR).permite(Accion.AJUSTAR_STOCK))
        self.assertFalse(permisos_para(RolUsuario.ENCARGADO_INVENTARIO).permite(Accion.AJUSTAR_STOCK))

    def test_fallo_auditoria_revierte_ajuste(self):
        self.post("/api/movimientos/entrada", {"id_producto": self.prod, "cantidad": 10}, 201)
        with patch("app.services.movimientos.registrar_auditoria", side_effect=RuntimeError("fallo simulado")):
            with self.assertRaises(RuntimeError):
                self.post("/api/movimientos/ajuste", {"id_producto": self.prod, "stock_nuevo": 2, "motivo": "Conteo físico"}, 201)
        with self.sesiones() as db:
            self.assertEqual(db.get(Producto, self.prod).stock_actual, 10)
            self.assertEqual(db.scalar(select(func.count()).select_from(Movimiento)), 1)


if __name__ == "__main__":
    unittest.main()
