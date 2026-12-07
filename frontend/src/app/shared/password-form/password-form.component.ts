import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { SessionResponse } from '../../core/models/dtos/inventory';
import { ApiError, ApiService, apiError } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'inv-password-form', imports: [FormsModule],
  templateUrl: './password-form.component.html', styleUrl: './password-form.component.css',
})
export class PasswordFormComponent {
  readonly employeeId = input<number>();
  readonly saved = output();
  readonly cancelled = output();
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);
  current = '';
  password = '';
  confirmation = '';

  fieldError(field: string) { return this.error()?.field === field ? this.error()?.message : ''; }

  submit() {
    if (this.busy()) return;
    this.error.set(null);
    if (this.employeeId() === undefined && !this.current) {
      this.error.set({ field: 'current_password', message: 'Ingresa tu contraseña actual.' });
      return;
    }
    if (this.password.length < 8) {
      this.error.set({ field: 'password', message: 'Usa al menos 8 caracteres.' });
      return;
    }
    if (this.password !== this.confirmation) {
      this.error.set({ field: 'confirmation', message: 'Las contraseñas no coinciden.' });
      return;
    }
    const data = { password: this.password, confirmation: this.confirmation };
    const path = this.employeeId() === undefined ? '/perfil/cambiar-contrasena' : '/empleados/' + this.employeeId() + '/restablecer-contrasena';
    this.busy.set(true);
    this.api.post<SessionResponse | null>(path, this.employeeId() === undefined ? { ...data, current_password: this.current } : data)
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: result => { if (result) this.auth.accept(result); this.saved.emit(); },
        error: error => this.error.set(apiError(error)),
      });
  }
}

