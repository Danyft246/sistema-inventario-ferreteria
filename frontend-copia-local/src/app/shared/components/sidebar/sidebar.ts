import { inject, Output, EventEmitter } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { Component } from '@angular/core';
import { Icon } from '../icon/icon';
@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  auth = inject(AuthService);
  @Output() selected = new EventEmitter<void>();
  items = [
    { path: 'panel', label: 'Panel principal', icon: 'dashboard' },
    { path: 'productos', label: 'Productos', icon: 'box' },
    { path: 'categorias', label: 'Categorías', icon: 'category' },
    { path: 'proveedores', label: 'Proveedores', icon: 'truck', admin: true },
    { path: 'usuarios', label: 'Usuarios y permisos', icon: 'users', admin: true },
    { path: 'movimientos', label: 'Movimientos e historial', icon: 'movement' },
    { path: 'auditoria', label: 'Auditoría', icon: 'shield', admin: true },
    { path: 'perfil', label: 'Mi perfil', icon: 'user' },
  ];
}
