import { Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PageConfig, RecordData } from '../../../core/models/inventory.model';
import { InventoryService } from '../../../core/services/inventory.service';
import { RecordDialog } from '../record-dialog/record-dialog';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import { StockBadge } from '../stock-badge/stock-badge';
import { SearchBar } from '../search-bar/search-bar';
import { EmptyState } from '../empty-state/empty-state';
import { Component } from '@angular/core';
@Component({
  selector: 'app-entity-table',
  standalone: true,
  imports: [FormsModule, MatButtonModule, StockBadge, SearchBar, EmptyState],
  templateUrl: './entity-table.html',
  styleUrl: './entity-table.scss',
})
export class EntityTable {
  @Input({ required: true }) config!: PageConfig;
  inv = inject(InventoryService);
  dialog = inject(MatDialog);
  snack = inject(MatSnackBar);
  search = '';
  status = 'Todos';
  category = 0;
  get editable() {
    return this.inv.auth.admin() && !['movements', 'audit'].includes(this.config.entity);
  }
  get creatable() {
    return this.editable || this.config.entity === 'movements';
  }
  rows() {
    return this.inv
      .rows(this.config.entity)
      .filter(
        (r) =>
          (!this.search ||
            Object.values(r).join(' ').toLowerCase().includes(this.search.toLowerCase())) &&
          (this.status === 'Todos' || r['status'] === this.status || r['type'] === this.status) &&
          (!this.category || r['categoryId'] === Number(this.category)),
      );
  }
  open(row?: RecordData) {
    this.dialog.open(RecordDialog, {
      width: '560px',
      maxWidth: '95vw',
      data: {
        title: (row ? 'Editar ' : 'Registrar ') + this.config.singular,
        fields: this.inv.fields(this.config.entity),
        value: row
          ? { ...row }
          : { id: 0, minimum: 0, unit: 'unidad', type: 'Entrada', quantity: 1 },
        save: (d: RecordData) => this.inv.save(this.config.entity, d),
      },
    });
  }
  toggle(row: RecordData) {
    this.dialog
      .open(ConfirmDialog, {
        data: (row['active'] ? '¿Desactivar ' : '¿Reactivar ') + row['name'] + '?',
      })
      .afterClosed()
      .subscribe((ok) => {
        if (ok) {
          try {
            this.inv.toggle(this.config.entity, row);
          } catch (e) {
            this.snack.open((e as Error).message, 'Cerrar', { duration: 5000 });
          }
        }
      });
  }
  password(row: RecordData) {
    this.dialog.open(RecordDialog, {
      width: '500px',
      data: {
        title: 'Cambiar contraseña de ' + row['username'],
        fields: [
          {
            key: 'password',
            label: 'Nueva contraseña (8 caracteres mínimo)',
            type: 'password',
            required: true,
          },
        ],
        value: {},
        save: (d: any) => this.inv.resetPassword(row.id, d.password),
      },
    });
  }
}
