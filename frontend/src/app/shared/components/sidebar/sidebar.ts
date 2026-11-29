import { inject, Output, EventEmitter } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { Component } from '@angular/core';
@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  auth = inject(AuthService);
  @Output() selected = new EventEmitter<void>();
  items = [
    { path: 'panel', label: 'Panel principal', icon: '▦' },
    { path: 'productos', label: 'Productos', icon: '▣' },
    { path: 'categorias', label: 'Categorías', icon: '◫' },
    { path: 'proveedores', label: 'Proveedores', icon: '◇', admin: true },
    { path: 'movimientos', label: 'Movimientos', icon: '⇄' },
    { path: 'usuarios', label: 'Usuarios y cuentas', icon: '♙', admin: true },
    { path: 'auditoria', label: 'Auditoría', icon: '◎', admin: true },
    { path: 'perfil', label: 'Mi perfil', icon: '●' },
  ];
}
