import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { Account } from '../../core/models/dtos/inventory';
import { ApiError, ApiService, apiError } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PasswordFormComponent } from '../../shared/password-form/password-form.component';

@Component({
  selector: 'inv-profile', imports: [FormsModule, ModalComponent, PasswordFormComponent, IconComponent],
  templateUrl: './profile.component.html', styleUrl: './profile.component.css',
})
export class ProfileComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  readonly mode = signal<'edit' | 'password' | null>(null);
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly notice = signal('');
  firstName = '';
  lastName = '';
  private version = 0;

  showEdit(account: Account) {
    this.firstName = account.first_name;
    this.lastName = account.last_name;
    this.version = account.version;
    this.notice.set('');
    this.error.set(null);
    this.mode.set('edit');
  }
  reload() {
    this.api.get<Account>('/perfil').subscribe({
      next: account => { this.auth.account.set(account); this.showEdit(account); },
      error: error => this.error.set(apiError(error)),
    });
  }
  save() {
    if (this.busy()) return;
    this.error.set(null);
    const fields = { first_name: this.firstName.trim(), last_name: this.lastName.trim() };
    if (!fields.first_name || !fields.last_name) {
      this.error.set({ field: !fields.first_name ? 'first_name' : 'last_name', message: 'Completa este campo.' });
      return;
    }
    this.busy.set(true);
    this.api.patch<Account>('/perfil', { ...fields, version: this.version }).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: account => { this.auth.account.set(account); this.mode.set(null); this.notice.set('Tus datos se actualizaron.'); },
      error: error => this.error.set(apiError(error)),
    });
  }
}

