# FerroControl — copia funcional con localStorage

## Estilo visual basado en las referencias

Se aplicó la paleta azul (#005187, #4d82bc, #84b6f4, #c4dafa y #fcffff):
sidebar degradado con motivos de herramientas, iconos vectoriales, cabecera
compacta, login dividido en dos áreas, tarjetas de indicadores, tablas claras
y formularios con el mismo lenguaje visual. Perfil, Auditoría y 404 heredan
el estilo aunque no tengan una imagen de referencia específica.

Las tablas agrupan marca/unidad bajo Producto, mínimo junto al stock,
actividad bajo el estado de stock y RUC bajo Proveedor. Los datos y la búsqueda
siguen conservándose. Los botones de iconos mantienen sus tooltips y nombres
accesibles. El menú lateral se pliega en pantallas pequeñas.

Se conservaron las funciones existentes. No se añadieron «Recordarme»,
recuperación de contraseña, acceso sin credenciales por rol, copias de
seguridad, paginación ni una conexión SQLite por aparecer en las imágenes.
Movimientos e historial siguen en la misma página y el registro usa su modal.
El panel conserva sus indicadores reales, incluido el contador de movimientos;
no suma unidades de medida distintas ni copia las cifras ilustrativas.

Esta carpeta es una copia independiente de `frontend`. Aplica los cambios de
`FerreControl_detalles_funcionalidades.txt` sobre el proyecto Angular existente.
El frontend original y el backend se conservan.

## Abrir la copia

Desde esta carpeta:

```powershell
npm ci
npm start
```

Si las dependencias ya están instaladas, basta con `npm start`.
Dirección: http://localhost:4201
Cuenta inicial: **administrador** / **12345678**.

La copia usa la clave `ferrocontrol_copia_cambios_v1`; la versión original usa
`ferrocontrol_local_v2`. Además, cada puerto tiene su propio almacenamiento.
La copia comienza con datos de demostración. No importa automáticamente datos
que ya se hubieran registrado en otro navegador o en la versión original.

## Cambios aplicados

1. **Productos**: un único formulario para el panel y la tabla, con nombre,
   marca, unidad, código, categoría, proveedor, stock inicial, mínimo y ubicación.
   Se conserva también la descripción que ya existía. Las validaciones aparecen
   junto al campo. Al crear con stock positivo se registra una entrada
   «Stock inicial» con el usuario responsable, dentro del mismo guardado local.
2. **Edición de producto**: precarga datos, valida código único y no permite
   cambiar stock. Cambiar el mínimo recalcula la alerta. El estado de stock
   (Disponible/Stock bajo/Agotado) y la actividad (Activo/Desactivado) son
   independientes.
3. **Menú de producto**: registrar movimiento preseleccionado, ver historial
   filtrado y activar/desactivar con confirmación. El empleado solo tiene las
   acciones operativas. No hay eliminación.
4. **Categorías**: mismo formulario para crear/editar, estado y descripción
   limitada a 255 caracteres. No se desactiva con productos activos; el mensaje
   incluye su cantidad. Las referencias usan ID y los nombres se actualizan
   automáticamente. El panel cuenta categorías activas.
5. **Proveedores**: nombre, RUC único de 11 dígitos, correo válido, teléfono de
   9 dígitos y estado. Los productos se cuentan automáticamente. Pueden
   desactivarse sin romper vínculos; al crear productos solo se ofrecen activos.
   En edición se puede conservar el proveedor inactivo ya asignado.
6. **Usuarios y permisos**: registro y edición de nombre, usuario, rol y estado;
   contraseña con confirmación y visualización breve. En edición dejar ambas
   contraseñas vacías conserva la anterior. Se permiten varios administradores,
   según la confirmación del usuario. No se permite autodesactivarse ni
   desactivar o degradar al último administrador activo.
7. **Contraseñas**: hashes PBKDF2-SHA-256 con 210 000 iteraciones y sal aleatoria
   por clave. Nunca se persisten la contraseña introducida ni la confirmación.
   Si esta copia tenía cuentas guardadas antes de la mejora, se convierten a
   hashes automáticamente. Login, perfil y formularios esperan esa conversión.
8. **Acceso y permisos**: validación de cuenta activa y contraseña; las rutas,
   botones y servicios restringen las operaciones administrativas. No hay
   botones para entrar sin credenciales. Los empleados registran entradas y
   salidas; los ajustes requieren administrador.
9. **Historial**: se conserva en la página Movimientos (`/movimientos`), donde
   ya estaba. «Ver historial» abre `/movimientos?producto=ID`; el filtro puede
   retirarse. Se guarda el ID real de la cuenta que registró cada movimiento.
10. **Contadores y mensajes**: actualizaciones sin recargar en productos,
    categorías, proveedores y panel. La tabla indica cantidad mostrada y total;
    si un filtro oculta un registro nuevo, avisa. Los modales incluyen X,
    Cancelar y la acción propia, sin botones duplicados.

El documento se refería a otra maqueta con formularios provisionales. Esos
marcadores no estaban en esta versión; se adaptaron los cambios a los componentes
reales, sin crear otra interfaz paralela. «Copias de seguridad» no tiene página
en esta versión y no se añadió una nueva.

## Datos y decisiones

El proveedor y los productos iniciales son ficticios. La validación de RUC es
de longitud y unicidad local; no consulta una entidad externa.
Los saldos iniciales de los datos de demostración nuevos tienen movimientos
de entrada. Los registros de copias anteriores sin proveedor se conservan;
al editarlos se debe asignar uno, sin inventar relaciones históricas.

Esta sigue siendo una demostración en el navegador. Los hashes evitan guardar
contraseñas legibles, pero los permisos y datos de localStorage pueden alterarse
desde el propio navegador. La seguridad real dependerá de la futura integración
con el backend. Esta revisión no cambia contratos ni tablas del backend.

## Comprobaciones

```powershell
npm run build
npm test -- --watch=false
```

Las pruebas comprueban cuentas, roles, protección de administradores,
migración de claves, saldos, stock inicial, contadores, vínculos, filtros,
formularios y rutas. Usan almacenamiento aislado de pruebas; no borran el
almacenamiento real del navegador.
