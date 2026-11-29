import { inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../../core/services/auth.service';
import { Component } from '@angular/core';
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatInputModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  auth = inject(AuthService);
  router = inject(Router);
  username = '';
  password = '';
  show = false;
  error = '';
  timer?: ReturnType<typeof setTimeout>;
  reveal() {
    this.show = !this.show;
    clearTimeout(this.timer);
    if (this.show) this.timer = setTimeout(() => (this.show = false), 4000);
  }
  login() {
    try {
      this.auth.login(this.username, this.password);
      void this.router.navigate(['/panel']);
    } catch (e) {
      this.error = (e as Error).message;
    }
  }
  ngOnDestroy() {
    clearTimeout(this.timer);
  }
}
