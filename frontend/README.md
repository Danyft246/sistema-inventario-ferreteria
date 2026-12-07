# Frontend del sistema de inventario

Angular y Tailwind. Los componentes están agrupados por funcionalidad en `src/app/features`, el layout del personal está en `layout/staff` y el consumo de la API está en `core`.

Con el backend local en marcha:

```powershell
npm.cmd ci
npm.cmd start
```

Abre `http://localhost:4201`. Para verificar el frontend, ejecuta `npm.cmd run build` y `npm.cmd test`. La guía del backend explica el despliegue y las pruebas de ambos roles.
