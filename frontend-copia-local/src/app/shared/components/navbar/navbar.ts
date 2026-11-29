import { inject, Output, EventEmitter } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../../../core/services/auth.service';
import { Component } from '@angular/core';
import { Icon } from '../icon/icon';
@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [MatButtonModule, Icon],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class Navbar {
  auth = inject(AuthService);
  router = inject(Router);
  readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  @Output() toggleMenu = new EventEmitter<void>();
  pageTitle() {
    const titles: Record<string, string> = {
      panel: 'Panel principal',
      productos: 'Productos',
      categorias: 'Categorías',
      proveedores: 'Proveedores',
      movimientos: 'Movimientos e historial',
      usuarios: 'Usuarios y permisos',
      auditoria: 'Auditoría',
      perfil: 'Mi perfil',
    };
    return titles[this.currentUrl().split('?')[0].split('/')[1]] || 'FerroControl';
  }
  initials() {
    return (
      this.auth
        .user()
        ?.name.split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((s) => s[0])
        .join('')
        .toUpperCase() || ''
    );
  }
  logout() {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
