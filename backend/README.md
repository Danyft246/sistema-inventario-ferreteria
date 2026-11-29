# Backend de inventario

API local con FastAPI, SQLAlchemy y SQLite. Incluye autenticación, cuentas
de encargados, categorías, productos, proveedores, movimientos y auditoría.

## Iniciar desde la carpeta backend

```powershell
.venv\Scripts\Activate.ps1
python -m fastapi dev app/main.py
```

Documentación interactiva: http://127.0.0.1:8000/docs
En una instalación nueva se crea el administrador `admin` con contraseña
`Admin1234`, salvo que se configuren ADMIN_USUARIO y ADMIN_CONTRASENA.
Las cuentas existentes conservan sus contraseñas. El administrador puede
cambiar la suya desde `/api/usuarios/me/contrasena`.

## Organización y POO

- `models/`: entidades persistentes y columnas de las tablas.
  `Producto` ofrece un stock de solo lectura y métodos de entrada, salida y
  ajuste. Estos métodos validan cantidades, disponibilidad y saldo suficiente.
  `_stock_actual` es un atributo interno por convención de Python; no es una
  barrera frente a código que deliberadamente acceda al atributo o use SQL.
- `schemas/`: validación y formato de los datos que recibe y responde la API.
- `routers/`: endpoints y traducción de solicitudes a operaciones.
- `services/movimientos.py`: `OperacionStock` es abstracta; `EntradaStock`,
  `SalidaStock` y `AjusteStock` heredan de ella e implementan `aplicar`.
  `ServicioMovimientos` recibe cualquier operación mediante el mismo contrato.
  Esto integra abstracción, herencia y polimorfismo en el flujo real.
- `security/permisos.py`: políticas de administrador y encargado con el
  contrato abstracto `PermisosRol`. Las rutas y servicios usan estas políticas.
- `services/errores.py`: errores de reglas del negocio. `main.py` los convierte
  en respuestas HTTP con el campo `detail`.
- `services/auditoria.py`: registro de acciones administrativas.
- `database/`: conexión, sesiones y creación inicial de tablas.
- `data/inventario.db`: datos locales. No subir este archivo a GitHub.

Para registrar una salida, la ruta crea `SalidaStock`, el servicio llama a
`crear_registro`, la operación llama a `Producto.registrar_salida`, y la misma
transacción guarda saldo e historial. Si algo falla se revierte la transacción.
Un ajuste guarda además su auditoría dentro de esa misma transacción.

## Cambios de esta revisión

- El stock se modifica mediante métodos del producto y operaciones especializadas.
- Los permisos administrativos se resuelven mediante políticas por rol.
- Se bloquea el cambio de contraseña propia del encargado: lo realiza el
  administrador, conforme al requisito acordado.
- Se valida el motivo de ajuste después de quitar espacios.
- Se reserva la escritura en SQLite antes de calcular el saldo de movimientos
  para evitar que dos solicitudes sobrescriban sus cambios de stock.
- Se conservan columnas, tablas, endpoints y formatos de respuesta. No se
  requiere borrar la base de datos ni migrar los registros existentes.

## Pruebas aisladas

```powershell
python -m unittest discover -s tests -p test_poo.py -v
```

Estas pruebas crean una base temporal y no ejecutan la inicialización de la
base real. Cubren stock, errores y reversión, auditoría de ajustes, roles,
sesión única, contraseñas, catálogos y reactivación.
`tests/test_integracion.py` es una prueba anterior contra un servidor en marcha;
no debe confundirse con la batería aislada y modifica los datos de ese servidor.

## Alcance actual

El frontend sigue funcionando con localStorage. La integración con Angular
queda para la etapa autorizada por el equipo; no se ha conectado en esta revisión.
Las copias de seguridad no tienen endpoint implementado. Su inclusión y
comportamiento quedan pendientes de confirmar según el alcance final.
