import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { MainLayout } from './layouts/main-layout/main-layout';
import { Login } from './pages/login/login';
export const routes: Routes = [
  { path: 'login', component: Login, title: 'Acceso · FerroControl' },
  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'panel' },
      {
        path: 'panel',
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
        title: 'Panel · FerroControl',
      },
      {
        path: 'productos',
        loadComponent: () => import('./pages/products/products').then((m) => m.Products),
        title: 'Productos · FerroControl',
      },
      {
        path: 'categorias',
        loadComponent: () => import('./pages/categories/categories').then((m) => m.Categories),
        title: 'Categorías · FerroControl',
      },
      {
        path: 'proveedores',
        loadComponent: () => import('./pages/suppliers/suppliers').then((m) => m.Suppliers),
        title: 'Proveedores · FerroControl',
        canActivate: [roleGuard],
      },
      {
        path: 'movimientos',
        loadComponent: () => import('./pages/movements/movements').then((m) => m.Movements),
        title: 'Movimientos · FerroControl',
      },
      {
        path: 'usuarios',
        loadComponent: () => import('./pages/users/users').then((m) => m.Users),
        title: 'Usuarios · FerroControl',
        canActivate: [roleGuard],
      },
      {
        path: 'auditoria',
        loadComponent: () => import('./pages/audit/audit').then((m) => m.Audit),
        title: 'Auditoría · FerroControl',
        canActivate: [roleGuard],
      },
      {
        path: 'perfil',
        loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
        title: 'Perfil · FerroControl',
      },
    ],
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
    title: 'Página no encontrada',
  },
];
