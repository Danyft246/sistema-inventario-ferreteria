import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Page } from '../models/dtos/inventory';

export type Params = Record<string, string | number | boolean | null | undefined>;

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  get<T>(path: string, params: Params = {}) {
    const valid = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value != null));
    return this.http.get<T>(environment.apiBaseUrl + path, { params: valid as Record<string, string | number | boolean> });
  }
  list<T>(path: string, params: Params = {}) { return this.get<Page<T>>(path, params); }
  post<T>(path: string, body: unknown) { return this.http.post<T>(environment.apiBaseUrl + path, body); }
  patch<T>(path: string, body: unknown) { return this.http.patch<T>(environment.apiBaseUrl + path, body); }
}

export interface ApiError {
  message: string;
  field?: string;
  code?: string;
  stock?: string;
  active_count?: number;
}

export function apiError(error: unknown): ApiError {
  if (!(error instanceof HttpErrorResponse)) return { message: 'Ocurrió un error inesperado.' };
  if (error.status === 0) return { message: 'No se pudo conectar con la API. Inténtalo de nuevo.' };
  const detail: unknown = error.error?.detail;
  if (typeof detail === 'string') return { message: detail };
  if (Array.isArray(detail)) {
    const issue = detail[0];
    return { message: 'Revisa el valor de este campo.', field: issue?.loc?.at(-1) };
  }
  if (detail && typeof detail === 'object' && 'message' in detail) return detail as ApiError;
  return { message: 'No se pudo completar la operación.' };
}

