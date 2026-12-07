import { effect, signal } from '@angular/core';
import { ApiService, apiError, Params } from '../core/services/api.service';
import { Amount } from '../core/models/dtos/inventory';

export class ListState<T> {
  readonly rows = signal<T[]>([]);
  readonly total = signal(0);
  readonly quantityTotal = signal<Amount | null>(null);
  readonly page = signal(1);
  readonly size = signal(10);
  readonly filters = signal<Params>({});
  readonly loading = signal(true);
  readonly error = signal('');
  private readonly revision = signal(0);

  constructor(api: ApiService, path: string, filters: Params = {}) {
    this.filters.set(filters);
    effect(onCleanup => {
      this.revision();
      const page = this.page();
      const size = this.size();
      const currentFilters = this.filters();
      this.loading.set(true);
      this.error.set('');
      const timer = setTimeout(() => {
        const request = api.list<T>(path, { ...currentFilters, page, size }).subscribe({
          next: result => {
            this.total.set(result.total);
            this.quantityTotal.set(result.quantity_total ?? null);
            const last = Math.max(1, Math.ceil(result.total / size));
            if (page > last) this.page.set(last);
            this.rows.set(result.items);
            this.loading.set(false);
          },
          error: error => { this.error.set(apiError(error).message); this.loading.set(false); },
        });
        cleanup = () => request.unsubscribe();
      }, 110);
      let cleanup: (() => void) | undefined;
      onCleanup(() => { clearTimeout(timer); cleanup?.(); });
    });
  }

  filter(key: string, value: Params[string]) {
    this.filters.update(filters => ({ ...filters, [key]: value }));
    this.page.set(1);
  }

  resize(size: number) {
    this.page.set(1);
    this.size.set(size);
  }

  refresh() { this.revision.update(value => value + 1); }
}

