import { Component, inject, Injector, input, OnInit, runInInjectionContext, signal } from '@angular/core';
import { Movement, Product } from '../../../core/models/dtos/inventory';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { amount, price } from '../../../shared/format';
import { ListState } from '../../../shared/list-state';
import { MovementTableComponent } from '../../../shared/movement-table/movement-table.component';
import { PaginationComponent } from '../../../shared/pagination/pagination.component';
import { CatalogKind, CatalogRow } from '../catalog-data';

@Component({
  selector: 'inv-catalog-detail', imports: [MovementTableComponent, PaginationComponent],
  templateUrl: './catalog-detail.component.html', styleUrl: './catalog-detail.component.css',
})
export class CatalogDetailComponent implements OnInit {
  readonly row = input.required<CatalogRow>();
  readonly kind = input.required<CatalogKind>();
  readonly activeOnly = input(false);
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly injector = inject(Injector);
  readonly historyTab = signal(false);
  products?: ListState<Product>;
  history?: ListState<Movement>;
  readonly amount = amount;
  readonly price = price;

  ngOnInit() {
    if (this.kind() === 'categorias') {
      this.products = runInInjectionContext(this.injector, () => new ListState<Product>(this.api, '/productos', {
        category_id: this.row().id, active: this.activeOnly() || !this.auth.isAdmin() ? true : null,
      }));
    }
  }
  tab(history: boolean) {
    this.historyTab.set(history);
    if (history && !this.history) {
      this.history = runInInjectionContext(this.injector, () => new ListState<Movement>(this.api, '/movimientos', { product_id: this.row().id }));
    }
  }
}

