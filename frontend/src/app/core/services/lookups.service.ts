import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import { Category, Option, Product, Supplier } from '../models/dtos/inventory';
import { ApiService, Params } from './api.service';
import { amount } from '../../shared/format';

@Injectable({ providedIn: 'root' })
export class LookupsService {
  private readonly api = inject(ApiService);
  categories = (q: string, active?: boolean) => this.api.list<Category>('/categorias', { q, active, sort: 'name', size: 50 })
    .pipe(map(result => result.items.map(row => ({ label: row.name, value: String(row.id) }))));
  suppliers = (q: string) => this.api.list<Supplier>('/proveedores', { q, active: true, size: 50 })
    .pipe(map(result => result.items.map(row => ({ label: row.name, value: String(row.id), subtitle: row.ruc }))));
  products = (q: string, params: Params = {}) => this.api.list<Product>('/productos', { q, size: 50, ...params })
    .pipe(map(result => result.items.map(row => ({
      label: row.name, value: String(row.id), subtitle: amount(row.stock) + ' · ' + row.unit.name,
    } satisfies Option))));
}

