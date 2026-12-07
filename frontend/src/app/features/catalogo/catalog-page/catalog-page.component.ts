import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { Option } from '../../../core/models/dtos/inventory';
import { ApiError, ApiService, apiError } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { LookupsService } from '../../../core/services/lookups.service';
import { amount, dateTime, price } from '../../../shared/format';
import { IconComponent } from '../../../shared/icon/icon.component';
import { ListState } from '../../../shared/list-state';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { PaginationComponent } from '../../../shared/pagination/pagination.component';
import { PasswordFormComponent } from '../../../shared/password-form/password-form.component';
import { PickerComponent } from '../../../shared/picker/picker.component';
import { CatalogKind, CatalogRow, catalogData } from '../catalog-data';
import { CatalogDetailComponent } from '../catalog-detail/catalog-detail.component';
import { CatalogFormComponent } from '../catalog-form/catalog-form.component';

type Dialog = { type: 'form' | 'detail' | 'state' | 'password'; row?: CatalogRow; activeOnly?: boolean };
@Component({
 selector: 'inv-catalog-page',
 imports: [IconComponent, ModalComponent, CatalogFormComponent, CatalogDetailComponent, PaginationComponent, PickerComponent, PasswordFormComponent],
 templateUrl: './catalog-page.component.html', styleUrl: './catalog-page.component.css',
})
export class CatalogPageComponent {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly lookups = inject(LookupsService);
  readonly kind = inject(ActivatedRoute).snapshot.data['kind'] as CatalogKind;
  readonly info = catalogData[this.kind];
  readonly list = new ListState<CatalogRow>(this.api, this.info.path, { sort: this.kind === 'categorias' ? 'recent' : 'name' });
  readonly dialog = signal<Dialog | null>(null);
  readonly busy = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly notice = signal('');
  readonly category = signal<Option | null>(null);
  readonly findCategories = (q: string) => this.lookups.categories(q);
  readonly amount = amount;
  readonly price = price;
  readonly dateTime = dateTime;

  setCategory(option: Option | null) {
    this.category.set(option);
    this.list.filter('category_id', option?.value);
  }
  open(type: Dialog['type'], row?: CatalogRow, activeOnly = false) {
    this.error.set(null);
    this.notice.set('');
    this.dialog.set({ type, row, activeOnly });
  }
  close() { this.dialog.set(null); this.error.set(null); }

  saved(message = 'Cambios guardados.') {
    this.close();
    this.notice.set(message);
    this.list.refresh();
  }
  name(row: CatalogRow | undefined) {
    return row?.name || [row?.first_name, row?.last_name].filter(Boolean).join(' ');
  }
  title(dialog: Dialog) {
    if (dialog.type === 'form') return dialog.row ? 'Editar ' + this.info.label : this.kind === 'cuentas' ? 'Nueva cuenta de empleado' : this.info.create;
    if (dialog.type === 'password') return 'Restablecer contraseña';
    if (dialog.type === 'state') return (dialog.row?.active ? 'Desactivar ' : 'Activar ') + this.info.label;
    return (this.kind === 'categorias' ? 'Productos de ' : '') + this.name(dialog.row);
  }
  toggle(row: CatalogRow) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.api.patch(this.info.path + '/' + row.id, { active: !row.active, version: row.version })
      .pipe(finalize(() => this.busy.set(false))).subscribe({
        next: () => this.saved(row.active ? 'Registro desactivado.' : 'Registro activado.'),
        error: error => { this.error.set(apiError(error)); this.list.refresh(); },
      });
  }
}

