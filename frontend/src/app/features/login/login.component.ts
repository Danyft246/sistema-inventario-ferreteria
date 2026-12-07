import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { apiError } from '../../core/services/api.service';
import { IconComponent } from '../../shared/icon/icon.component';

@Component({
  selector: 'inv-login', imports: [FormsModule, IconComponent],
  templateUrl: './login.component.html', styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  username = '';
  password = '';
  readonly visible = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');

  submit() {
    if (this.busy() || !this.username.trim() || !this.password) return;
    this.busy.set(true);
    this.error.set('');
    this.auth.login(this.username.trim(), this.password).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: result => void this.router.navigateByUrl(result.account.role === 'admin' ? '/administracion/productos' : '/operacion/productos', { replaceUrl: true }),
      error: error => this.error.set(apiError(error).message),
    });
  }
}

