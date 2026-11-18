import unittest
import os
from uuid import uuid4

import httpx
from sqlalchemy import delete, or_, select

from app.database.session import SessionLocal
from app.models.auditoria import Auditoria
from app.models.categoria import Categoria
from app.models.movimientos import Movimiento
from app.models.productos import Producto
from app.models.proveedores import Proveedor
from app.models.sesiones import SesionActiva
from app.models.usuarios import Usuario
from app.security.contrasenas import generar_hash_token


class BackendIntegracionTest(unittest.TestCase):
    def test_flujo_principal(self) -> None:
        sufijo = uuid4().hex[:8]
        categoria_nombre = f"Prueba {sufijo}"
        producto_codigo = f"TEST-{sufijo}"
        proveedor_nombre = f"Proveedor {sufijo}"
        empleado_usuario = f"empleado_{sufijo}"

        with httpx.Client(base_url=os.getenv("TEST_BASE_URL", "http://127.0.0.1:8001"), timeout=10) as cliente:
            login = cliente.post("/api/auth/iniciar-sesion", json={"nombre_usuario": "admin", "contrasena": "Admin1234"})
            self.assertEqual(login.status_code, 200, login.text)
            token_admin = login.json()["token"]
            admin_headers = {"Authorization": f"Bearer {token_admin}"}

            categoria = cliente.post("/api/categorias", headers=admin_headers, json={"nombre": categoria_nombre, "descripcion": "Categoría de prueba"})
            self.assertEqual(categoria.status_code, 201, categoria.text)
            id_categoria = categoria.json()["id_categoria"]

            producto = cliente.post("/api/productos", headers=admin_headers, json={"codigo": producto_codigo, "nombre": "Producto de prueba", "descripcion": None, "id_categoria": id_categoria, "unidad_medida": "unidad", "stock_minimo": 2})
            self.assertEqual(producto.status_code, 201, producto.text)
            id_producto = producto.json()["id_producto"]

            entrada = cliente.post("/api/movimientos/entrada", headers=admin_headers, json={"id_producto": id_producto, "cantidad": 10, "motivo": "Prueba"})
            self.assertEqual(entrada.status_code, 201, entrada.text)
            salida = cliente.post("/api/movimientos/salida", headers=admin_headers, json={"id_producto": id_producto, "cantidad": 3, "motivo": "Prueba"})
            self.assertEqual(salida.status_code, 201, salida.text)
            ajuste = cliente.post("/api/movimientos/ajuste", headers=admin_headers, json={"id_producto": id_producto, "stock_nuevo": 5, "motivo": "Conteo físico"})
            self.assertEqual(ajuste.status_code, 201, ajuste.text)

            self.assertEqual(cliente.patch(f"/api/productos/{id_producto}/desactivar", headers=admin_headers).status_code, 200)
            self.assertEqual(cliente.patch(f"/api/categorias/{id_categoria}/desactivar", headers=admin_headers).status_code, 200)
            self.assertEqual(cliente.patch(f"/api/categorias/{id_categoria}/activar", headers=admin_headers).status_code, 200)
            self.assertEqual(cliente.patch(f"/api/productos/{id_producto}/activar", headers=admin_headers).status_code, 200)

            proveedor = cliente.post("/api/proveedores", headers=admin_headers, json={"nombre": proveedor_nombre, "correo": "prueba@example.com", "telefono": "999999999"})
            self.assertEqual(proveedor.status_code, 201, proveedor.text)
            id_proveedor = proveedor.json()["id_proveedor"]
            self.assertEqual(cliente.patch(f"/api/proveedores/{id_proveedor}/desactivar", headers=admin_headers).status_code, 200)
            self.assertEqual(cliente.patch(f"/api/proveedores/{id_proveedor}/activar", headers=admin_headers).status_code, 200)

            empleado = cliente.post("/api/usuarios", headers=admin_headers, json={"nombre_usuario": empleado_usuario, "nombre_completo": "Empleado de prueba", "contrasena": "Empleado123"})
            self.assertEqual(empleado.status_code, 201, empleado.text)
            id_empleado = empleado.json()["id_usuario"]
            self.assertEqual(cliente.patch(f"/api/usuarios/{id_empleado}/desactivar", headers=admin_headers).status_code, 200)
            self.assertEqual(cliente.patch(f"/api/usuarios/{id_empleado}/activar", headers=admin_headers).status_code, 200)

            auditoria = cliente.get("/api/auditoria", headers=admin_headers)
            self.assertEqual(auditoria.status_code, 200, auditoria.text)
            self.assertGreater(len(auditoria.json()), 0)

            login_empleado = cliente.post("/api/auth/iniciar-sesion", json={"nombre_usuario": empleado_usuario, "contrasena": "Empleado123"})
            self.assertEqual(login_empleado.status_code, 200, login_empleado.text)
            empleado_headers = {"Authorization": f"Bearer {login_empleado.json()['token']}"}
            self.assertEqual(cliente.get("/api/productos", headers=empleado_headers).status_code, 200)
            self.assertEqual(cliente.get("/api/auditoria", headers=empleado_headers).status_code, 403)

        with SessionLocal() as db:
            empleado_db = db.scalar(select(Usuario).where(Usuario.nombre_usuario == empleado_usuario))
            producto_db = db.scalar(select(Producto).where(Producto.codigo == producto_codigo))
            categoria_db = db.scalar(select(Categoria).where(Categoria.nombre == categoria_nombre))
            proveedor_db = db.scalar(select(Proveedor).where(Proveedor.nombre == proveedor_nombre))
            if producto_db:
                db.execute(delete(Movimiento).where(Movimiento.id_producto == producto_db.id_producto))
            db.execute(delete(SesionActiva).where(SesionActiva.token_hash.in_([generar_hash_token(token_admin), generar_hash_token(login_empleado.json()["token"])])))
            condiciones_auditoria = []
            if producto_db:
                condiciones_auditoria.append((Auditoria.entidad == "PRODUCTO") & (Auditoria.id_entidad == producto_db.id_producto))
            if categoria_db:
                condiciones_auditoria.append((Auditoria.entidad == "CATEGORIA") & (Auditoria.id_entidad == categoria_db.id_categoria))
            if proveedor_db:
                condiciones_auditoria.append((Auditoria.entidad == "PROVEEDOR") & (Auditoria.id_entidad == proveedor_db.id_proveedor))
            if empleado_db:
                condiciones_auditoria.append((Auditoria.entidad == "USUARIO") & (Auditoria.id_entidad == empleado_db.id_usuario))
                condiciones_auditoria.append(Auditoria.id_usuario == empleado_db.id_usuario)
            if condiciones_auditoria:
                db.execute(delete(Auditoria).where(or_(*condiciones_auditoria)))
            db.commit()
            if producto_db:
                db.delete(producto_db)
            if proveedor_db:
                db.delete(proveedor_db)
            if empleado_db:
                db.delete(empleado_db)
            db.commit()
            if categoria_db:
                db.delete(categoria_db)
                db.commit()


if __name__ == "__main__":
    unittest.main()
