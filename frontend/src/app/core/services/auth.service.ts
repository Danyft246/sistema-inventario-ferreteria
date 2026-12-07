import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, map, Observable, of, shareReplay, tap } from 'rxjs';
import { Account, SessionResponse } from '../models/dtos/inventory';
import { ApiService, apiError } from './api.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private checking?: Observable<Account | null>;
  readonly account = signal<Account | null>(null);
  readonly token = signal(sessionStorage.getItem('inventory.session'));
  readonly inactive = signal(false);
  readonly isAdmin = computed(() => this.account()?.role === 'admin');

  login(username: string, password: string) {
    return this.api.post<SessionResponse>('/sesion/login', { username, password }).pipe(
      tap(result => this.accept(result))
    );
  }
  accept(result: SessionResponse) {
    sessionStorage.setItem('inventory.session', result.token);
    this.token.set(result.token);
    this.account.set(result.account);
    this.inactive.set(false);
  }
  refresh() {
    if (!this.token()) return of(null);
    if (this.checking) return this.checking;
    const token = this.token();
    this.checking = this.api.get<Account>('/sesion').pipe(
      map(account => {
        if (this.token() !== token) return null;
        this.account.set(account);
        return account;
      }),
      catchError(error => {
        if (this.token() === token && error.status === 401) {
          this.expire(apiError(error).code === 'account_inactive');
        }
        return of(this.account());
      }),
      finalize(() => this.checking = undefined),
      shareReplay(1),
    );
    return this.checking;
  }
  expire(inactive: boolean) {
    sessionStorage.removeItem('inventory.session');
    this.token.set(null);
    if (inactive && this.account()) {
      this.inactive.set(true);
    } else {
      this.toLogin();
    }
  }
  toLogin() {
    this.inactive.set(false);
    this.account.set(null);
    this.token.set(null);
    sessionStorage.removeItem('inventory.session');
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }
  logout() {
    this.api.post('/sesion/logout', {}).pipe(finalize(() => this.toLogin())).subscribe({ error: () => {} });
  }
}

