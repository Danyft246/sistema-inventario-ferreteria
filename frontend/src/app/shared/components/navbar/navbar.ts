import { inject, Output, EventEmitter } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../../../core/services/auth.service';
import { Component } from '@angular/core';
@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [MatButtonModule],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
})
export class Navbar {
  auth = inject(AuthService);
  router = inject(Router);
  @Output() toggleMenu = new EventEmitter<void>();
  logout() {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
