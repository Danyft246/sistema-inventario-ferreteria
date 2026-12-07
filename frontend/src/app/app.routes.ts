import { Routes } from '@angular/router';
import { activeGuard, adminGuard, landing, staffGuard } from './core/guards/staff.guard';

const staff = () => import('./layout/staff/staff.component').then(module => module.StaffComponent);
const catalog = () => import('./features/catalogo/catalog-page/catalog-page.component').then(module => module.CatalogPageComponent);
const movements = () => import('./features/movimientos/movements/movements.component').then(module => module.MovementsComponent);
const profile = () => import('./features/perfil/profile.component').then(module => module.ProfileComponent);

const employee: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'productos' },
  { path: 'productos', loadComponent: catalog, data: { kind: 'productos' }, title: 'Productos · Sistema de inventario' },
  { path: 'categorias', loadComponent: catalog, data: { kind: 'categorias' }, title: 'Categorías · Sistema de inventario' },
  { path: 'movimientos', loadComponent: movements, title: 'Movimientos · Sistema de inventario' },
  { path: 'perfil', loadComponent: profile, title: 'Mi perfil · Sistema de inventario' },
];
const admin: Routes = [
  ...employee,
  { path: 'proveedores', loadComponent: catalog, data: { kind: 'proveedores' }, title: 'Proveedores · Sistema de inventario' },
  { path: 'auditoria', loadComponent: () => import('./features/auditoria/audit.component').then(module => module.AuditComponent), title: 'Auditoría · Sistema de inventario' },
  { path: 'cuentas', loadComponent: catalog, data: { kind: 'cuentas' }, title: 'Cuentas · Sistema de inventario' },
];

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/login/login.component').then(module => module.LoginComponent), title: 'Iniciar sesión · Sistema de inventario' },
  { path: 'administracion', loadComponent: staff, canActivate: [staffGuard, adminGuard], canActivateChild: [activeGuard], children: admin },
  { path: 'operacion', loadComponent: staff, canActivate: [staffGuard], canActivateChild: [activeGuard], children: employee },
  { path: '', pathMatch: 'full', redirectTo: landing },
  { path: '**', redirectTo: '' },
];

