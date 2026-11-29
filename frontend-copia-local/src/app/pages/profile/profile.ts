import { inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatDialog } from '@angular/material/dialog';
import { AuthService } from '../../core/services/auth.service';
import { StorageService } from '../../core/services/storage.service';
import { ConfirmDialog } from '../../shared/components/confirm-dialog/confirm-dialog';
import { Component } from '@angular/core';
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatInputModule],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  auth = inject(AuthService);
  store = inject(StorageService);
  dialog = inject(MatDialog);
  router = inject(Router);
  current = '';
  next = '';
  message = '';
  async change() {
    try {
      await this.auth.changePassword(this.current, this.next);
      this.current = '';
      this.next = '';
      this.message = 'Contraseña actualizada.';
    } catch (e) {
      this.message = (e as Error).message;
    }
  }
  reset() {
    this.dialog
      .open(ConfirmDialog, { data: '¿Restaurar la demostración? Se borrarán los cambios locales.' })
      .afterClosed()
      .subscribe((ok) => {
        if (ok) {
          this.store.reset();
          void this.router.navigate(['/login']);
        }
      });
  }
}
