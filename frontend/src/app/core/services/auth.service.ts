import { Injectable, computed, inject } from '@angular/core';
import { StorageService } from './storage.service';
@Injectable({ providedIn: 'root' })
export class AuthService {
  private store = inject(StorageService);
  readonly user = computed(
    () =>
      this.store.state().users.find((u) => u.id === this.store.state().session && u.active) ?? null,
  );
  readonly admin = computed(() => this.user()?.role === 'ADMINISTRADOR');
  login(username: string, password: string): void {
    const user = this.store
      .state()
      .users.find(
        (u) =>
          u.username.toLowerCase() === username.trim().toLowerCase() && u.password === password,
      );
    if (!user || !user.active)
      throw new Error('Usuario o contraseña incorrectos, o cuenta desactivada.');
    this.store.update((s) => {
      s.session = user.id;
    });
  }
  logout(): void {
    this.store.update((s) => {
      s.session = null;
    });
  }
  changePassword(current: string, next: string): void {
    if (!this.admin()) throw new Error('Solicita al administrador el cambio de contraseña.');
    if (current !== this.user()?.password) throw new Error('La contraseña actual no coincide.');
    if (next.length < 8) throw new Error('La nueva contraseña requiere al menos 8 caracteres.');
    this.store.update((s) => {
      s.users.find((u) => u.id === this.user()!.id)!.password = next;
    });
  }
}
