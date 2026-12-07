import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { exhaustMap, fromEvent, interval, merge } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';

@Component({
  selector: 'inv-staff', imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, ModalComponent],
  templateUrl: './staff.component.html', styleUrl: './staff.component.css',
})
export class StaffComponent {
  readonly auth = inject(AuthService);
  readonly mobile = signal(false);
  readonly initials = computed(() => [this.auth.account()?.first_name, this.auth.account()?.last_name]
    .map(value => value?.[0] ?? '').join('').toUpperCase());
  readonly nav = computed(() => {
    const base = this.auth.isAdmin() ? '/administracion/' : '/operacion/';
    const common = [
      { label: 'Productos', icon: 'inventory', url: base + 'productos' },
      { label: 'Categorías', icon: 'categories', url: base + 'categorias' },
      { label: 'Movimientos', icon: 'movements', url: base + 'movimientos' },
    ];
    if (this.auth.isAdmin()) common.push(
      { label: 'Proveedores', icon: 'suppliers', url: base + 'proveedores' },
      { label: 'Auditoría', icon: 'audit', url: base + 'auditoria' },
      { label: 'Cuentas', icon: 'accounts', url: base + 'cuentas' },
    );
    return [...common, { label: 'Mi perfil', icon: 'profile', url: base + 'perfil' }];
  });

  constructor() {
    merge(interval(5000), fromEvent(window, 'focus'), fromEvent(document, 'visibilitychange')).pipe(
      exhaustMap(() => this.auth.refresh()),
      takeUntilDestroyed(inject(DestroyRef)),
    ).subscribe();
  }
}

