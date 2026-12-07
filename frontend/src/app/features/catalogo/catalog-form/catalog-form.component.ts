import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { Option, Unit } from '../../../core/models/dtos/inventory';
import { ApiError, ApiService, apiError } from '../../../core/services/api.service';
import { LookupsService } from '../../../core/services/lookups.service';
import { PickerComponent } from '../../../shared/picker/picker.component';
import { CatalogKind, CatalogRow, catalogData } from '../catalog-data';

interface Field { key: string; label: string; type?: string; required?: boolean; limit?: number; span?: boolean; }
const fieldsByKind: Record<CatalogKind, Field[]> = {
  categorias: [
    { key: 'name', label: 'Nombre', required: true, limit: 140, span: true },
    { key: 'description', label: 'Descripción', type: 'textarea', limit: 400, span: true },
  ],
  productos: [
    { key: 'name', label: 'Nombre del producto', required: true, limit: 180, span: true },
    { key: 'description', label: 'Descripción', type: 'textarea', limit: 500, span: true },
  ],
  proveedores: [
    { key: 'name', label: 'Nombre o razón social', required: true, limit: 180, span: true },
    { key: 'ruc', label: 'RUC', required: true, limit: 11, type: 'ruc' },
    { key: 'contact', label: 'Persona de contacto', limit: 140 },
    { key: 'phone', label: 'Teléfono o WhatsApp', limit: 45, type: 'tel' },
    { key: 'email', label: 'Correo electrónico', limit: 160, type: 'email' },
    { key: 'address', label: 'Dirección', limit: 255, span: true },
  ],
  cuentas: [
    { key: 'first_name', label: 'Nombres', required: true, limit: 100 },
    { key: 'last_name', label: 'Apellidos', required: true, limit: 100 },
    { key: 'username', label: 'Nombre de usuario', required: true, limit: 60, span: true },
  ],
};
const passwordFields: Field[] = [
  { key: 'password', label: 'Contraseña', type: 'password', required: true, limit: 128 },
  { key: 'confirmation', label: 'Confirmar contraseña', type: 'password', required: true, limit: 128 },
];

@Component({
  selector: 'inv-catalog-form', imports: [FormsModule, PickerComponent],
  templateUrl: './catalog-form.component.html', styleUrl: './catalog-form.component.css',
})
export class CatalogFormComponent implements OnInit {
  readonly kind = input.required<CatalogKind>();
  readonly row = input<CatalogRow | null>(null);
  readonly saved = output();
  readonly cancelled = output();
  private readonly api = inject(ApiService);
  private readonly lookup = inject(LookupsService);
  readonly findCategories = (q: string) => this.lookup.categories(q, true);
  readonly units = signal<Unit[]>([]);
  readonly unitMode = signal(false);
  readonly unitBusy = signal(false);
  readonly unitError = signal('');
  readonly saving = signal(false);
  readonly visible = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly refreshed = signal<string[]>([]);
  fields: Field[] = [];
  values: Record<string, string | number | null> = {};
  category: Option | null = null;
  current: CatalogRow | null = null;
  private originalValues: Record<string, string | number | null> = {};
  unitName = '';
  unitDecimals = false;

  ngOnInit() {
    this.fields = [...fieldsByKind[this.kind()]];
    if (this.kind() === 'cuentas' && !this.row()) this.fields.push(...passwordFields);
    this.assign(this.row());
    if (this.kind() === 'productos') {
      this.api.get<Unit[]>('/unidades-medida').subscribe({
        next: units => this.units.set(units),
        error: error => this.error.set(apiError(error)),
      });
    }
  }

  private assign(row: CatalogRow | null) {
    this.current = row;
    const props = row as unknown as Record<string, string> | null;
    this.values = Object.fromEntries(this.fields.map(field => [field.key, props?.[field.key] ?? '']));
    if (this.kind() === 'productos') {
      this.values['stock_minimum'] = row?.stock_minimum ?? '';
      this.values['price'] = row?.price ?? '';
      this.values['unit_id'] = row?.unit_id ?? '';
      this.values['initial_stock'] = '';
      this.category = row?.category_id ? { label: row.category ?? '', value: String(row.category_id) } : null;
    }
    this.originalValues = { ...this.values };
  }

  reload() {
    if (!this.current || this.saving()) return;
    const old = this.current;
    const draft = { ...this.values };
    const category = this.category;
    const baseline = { ...this.originalValues };
    this.api.get<CatalogRow>(catalogData[this.kind()].path + '/' + this.current.id).subscribe({
      next: row => {
        this.assign(row);
        const changed = Object.keys(baseline).filter(key => String(baseline[key] ?? '') !== String(this.values[key] ?? ''));
        for (const key of Object.keys(draft)) {
          if (String(draft[key] ?? '') !== String(baseline[key] ?? '')) this.values[key] = draft[key];
        }
        if (old.category_id !== row.category_id) changed.push('category_id');
        if (category?.value !== (old.category_id ? String(old.category_id) : undefined)) this.category = category;
        const fieldTitles: Record<string, string> = { category_id: 'Categoría', unit_id: 'Unidad de medida', price: 'Precio de venta', stock_minimum: 'Stock mínimo' };
        this.refreshed.set(changed.map(key => {
          const label = this.fields.find(field => field.key === key)?.label ?? fieldTitles[key] ?? key;
          const value = key === 'category_id' ? row.category : key === 'unit_id' ? row.unit?.name : this.originalValues[key];
          return label + ': ' + (value ?? '—');
        }));
        this.error.set(null);
      },
      error: error => this.error.set(apiError(error)),
    });
  }

  addUnit() {
    if (!this.unitName.trim() || this.unitBusy()) return;
    this.unitBusy.set(true);
    this.unitError.set('');
    this.api.post<Unit>('/unidades-medida', { name: this.unitName.trim(), decimal_allowed: this.unitDecimals })
      .pipe(finalize(() => this.unitBusy.set(false))).subscribe({
        next: unit => {
          this.units.update(units => [...units, unit]);
          this.values['unit_id'] = unit.id;
          this.unitMode.set(false);
          this.unitName = '';
          this.unitDecimals = false;
        },
        error: error => this.unitError.set(apiError(error).message),
      });
  }

  unitStep() { return this.units().find(unit => unit.id === Number(this.values['unit_id']))?.decimal_allowed ? 0.001 : 1; }
  fieldError(key: string) { return this.error()?.field === key ? this.error()?.message ?? '' : ''; }

  submit() {
    if (this.saving() || this.unitBusy()) return;
    this.error.set(null);
    const data: Record<string, unknown> = {};
    for (const field of this.fields) {
      const raw = String(this.values[field.key] ?? '');
      const value = field.type === 'password' ? raw : raw.trim();
      if (field.required && !value) { this.error.set({ message: 'Completa este campo.', field: field.key }); return; }
      data[field.key] = value || null;
    }
    if (this.kind() === 'productos') {
      if (!this.category) { this.error.set({ field: 'category_id', message: 'Selecciona una categoría.' }); return; }
      if (!this.values['unit_id']) { this.error.set({ field: 'unit_id', message: 'Selecciona una unidad.' }); return; }
      if (this.values['stock_minimum'] === '' || this.values['stock_minimum'] === null) {
        this.error.set({ field: 'stock_minimum', message: 'Indica el stock mínimo.' }); return;
      }
      data['category_id'] = Number(this.category.value);
      data['unit_id'] = Number(this.values['unit_id']);
      data['stock_minimum'] = this.values['stock_minimum'];
      data['price'] = this.values['price'] === '' ? null : this.values['price'];
      if (!this.current) data['initial_stock'] = this.values['initial_stock'] || 0;
    }
    const path = catalogData[this.kind()].path;
    this.saving.set(true);
    const request = this.current
      ? this.api.patch(path + '/' + this.current.id, { ...data, version: this.current.version })
      : this.api.post(path, data);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.saved.emit(),
      error: error => this.error.set(apiError(error)),
    });
  }
}

