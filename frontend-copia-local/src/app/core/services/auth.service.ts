import { Injectable, computed, inject } from '@angular/core';
import { StorageService } from './storage.service';
import { hashPassword, verifyPassword } from '../security/password';
@Injectable({ providedIn: 'root' })
export class AuthService {
  private store = inject(StorageService);
  readonly user = computed(
    () =>
      this.store.state().users.find((u) => u.id === this.store.state().session && u.active) ?? null,
  );
  readonly admin = computed(() => this.user()?.role === 'ADMINISTRADOR');
  async login(username: string, password: string): Promise<void> {
    await this.store.ready;
    const user = this.store
      .state()
      .users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase());
    if (!user || !user.active || !(await verifyPassword(password, user.passwordHash)))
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
  async changePassword(current: string, next: string): Promise<void> {
    await this.store.ready;
    const actor = this.user();
    if (!actor || !this.admin())
      throw new Error('Solicita al administrador el cambio de contraseña.');
    if (!(await verifyPassword(current, actor.passwordHash)))
      throw new Error('La contraseña actual no coincide.');
    if (next.length < 8) throw new Error('La nueva contraseña requiere al menos 8 caracteres.');
    const hash = await hashPassword(next);
    if (this.user()?.id !== actor.id || !this.admin()) throw new Error('La sesión ha cambiado.');
    this.store.update((s) => {
      s.users.find((u) => u.id === actor.id)!.passwordHash = hash;
    });
  }
}
