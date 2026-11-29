import { Component, Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PageConfig, RecordData } from '../../../core/models/inventory.model';
import { InventoryService } from '../../../core/services/inventory.service';
import { RecordEditor } from '../../../core/services/record-editor.service';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import { StockBadge } from '../stock-badge/stock-badge';
import { SearchBar } from '../search-bar/search-bar';
import { EmptyState } from '../empty-state/empty-state';
import { Icon } from '../icon/icon';
@Component({
  selector: 'app-entity-table',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatMenuModule,
    MatTooltipModule,
    StockBadge,
    SearchBar,
    EmptyState,
    Icon,
  ],
  templateUrl: './entity-table.html',
  styleUrl: './entity-table.scss',
})
export class EntityTable {
  @Input({ required: true }) config!: PageConfig;
  inv = inject(InventoryService);
  editor = inject(RecordEditor);
  dialog = inject(MatDialog);
  snack = inject(MatSnackBar);
  router = inject(Router);
  route = inject(ActivatedRoute);
  search = '';
  status = 'Todos';
  category = 0;
  activity = 'Todos';
  productId = 0;
  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      this.productId = Number(params.get('producto')) || 0;
    });
  }
  get editable() {
    return this.inv.auth.admin() && !['movements', 'audit'].includes(this.config.entity);
  }
  get creatable() {
    return this.editable || this.config.entity === 'movements';
  }
  get actionColumn() {
    return this.editable || this.config.entity === 'products';
  }
  get createLabel() {
    return {
      products: 'Nuevo producto',
      categories: 'Nueva categoría',
      suppliers: 'Nuevo proveedor',
      users: 'Registrar usuario',
      movements: 'Registrar movimiento',
      audit: '',
    }[this.config.entity];
  }
  get columns() {
    const hidden =
      this.config.entity === 'products'
        ? ['brand', 'unit', 'minimum', 'availability']
        : this.config.entity === 'suppliers'
          ? ['ruc']
          : [];
    const columns = this.config.columns.filter((c) => !hidden.includes(c.key));
    if (this.config.entity === 'products')
      return [...columns].sort((a, b) => (a.key === 'name' ? -1 : b.key === 'name' ? 1 : 0));
    return columns;
  }
  rows() {
    return this.inv.rows(this.config.entity).filter(
      (r) =>
        (!this.search ||
          this.config.columns
            .map((c) => r[c.key])
            .join(' ')
            .toLowerCase()
            .includes(this.search.toLowerCase())) &&
        (this.status === 'Todos' || r['status'] === this.status || r['type'] === this.status) &&
        (!this.category || r['categoryId'] === Number(this.category)) &&
        (this.activity === 'Todos' || r['active'] === (this.activity === 'Activos')) &&
        (this.config.entity !== 'movements' ||
          !this.productId ||
          r['productId'] === Number(this.productId)),
    );
  }
  open(row?: RecordData) {
    this.editor
      .open(this.config.entity, row)
      .afterClosed()
      .subscribe((saved) => {
        if (saved && !row && !this.rows().some((r) => r.id === saved.id))
          this.snack.open(
            (this.config.entity === 'products'
              ? 'Producto registrado correctamente.'
              : 'Registro guardado.') + ' Los filtros actuales lo ocultan.',
            'Cerrar',
            { duration: 7000 },
          );
      });
  }
  movement(row: RecordData) {
    this.editor.open('movements', undefined, { productId: row.id });
  }
  history(row: RecordData) {
    void this.router.navigate(['/movimientos'], { queryParams: { producto: row.id } });
  }
  clearProduct() {
    this.productId = 0;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { producto: null },
      queryParamsHandling: 'merge',
    });
  }
  productLabel() {
    return (
      this.inv.store.state().products.find((p) => p.id === this.productId)?.['name'] ||
      'Producto ' + this.productId
    );
  }
  toggle(row: RecordData) {
    const action = row['active'] ? 'desactivar' : 'activar';
    this.dialog
      .open(ConfirmDialog, { data: '¿Seguro que deseas ' + action + ' ' + row['name'] + '?' })
      .afterClosed()
      .subscribe((ok) => {
        if (!ok) return;
        try {
          this.inv.toggle(this.config.entity, row);
        } catch (e) {
          this.snack.open((e as Error).message, 'Cerrar', { duration: 6000 });
        }
      });
  }
}
