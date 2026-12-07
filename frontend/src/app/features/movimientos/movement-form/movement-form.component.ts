import { Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subscription } from 'rxjs';
import { Direction, Kind, Option, Product, Reason } from '../../../core/models/dtos/inventory';
import { ApiError, ApiService, apiError } from '../../../core/services/api.service';
import { LookupsService } from '../../../core/services/lookups.service';
import { amount, previewStock } from '../../../shared/format';
import { PickerComponent } from '../../../shared/picker/picker.component';

@Component({
 selector: 'inv-movement-form', imports: [FormsModule, PickerComponent],
 templateUrl: './movement-form.component.html', styleUrl: './movement-form.component.css',
})
export class MovementFormComponent {
  private readonly api = inject(ApiService);
  private readonly lookups = inject(LookupsService);
  private readonly destroy = inject(DestroyRef);
  readonly saved = output();
  readonly cancelled = output();
  readonly busyChange = output<boolean>();
  readonly kind = signal<Kind>('entrada');
  readonly direction = signal<Direction | ''>('');
  readonly category = signal<Option | null>(null);
  readonly product = signal<Option | null>(null);
  readonly supplier = signal<Option | null>(null);
  readonly stock = signal<Product | null>(null);
  private productRequest?: Subscription;
  readonly quantity = signal<number | null>(null);
  readonly reasons = signal<Reason[]>([]);
  readonly saving = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly findCategories = (q: string) => this.lookups.categories(q, true);
  readonly findSuppliers = this.lookups.suppliers;
  readonly findProducts = (q: string) => this.lookups.products(q, { active: true, category_id: this.category()?.value });
  readonly amount = amount;
  reason = '';
  note = '';
  readonly reasonGroups = computed(() => {
    const groups = new Map<string, string[]>();
    for (const reason of this.reasons()) {
      if (!this.direction() || !reason.directions.includes(this.direction() as Direction)) continue;
      groups.set(reason.group, [...(groups.get(reason.group) ?? []), reason.name]);
    }
    return [...groups].map(([label, options]) => ({ label, options }));
  });
  readonly projected = computed(() => {
    const product = this.stock();
    if (!product || (this.kind() === 'ajuste' && !this.direction())) return null;
    return previewStock(product.stock, this.quantity(), this.kind() === 'salida' || this.direction() === 'restar');
  });

  constructor() {
    this.api.get<Reason[]>('/motivos-ajuste').pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: data => this.reasons.set(data),
      error: error => this.error.set(apiError(error)),
    });
  }

  changeKind(kind: Kind) {
    this.kind.set(kind);
    this.supplier.set(null);
    this.changeDirection('');
  }

  changeDirection(direction: Direction | '') {
    this.direction.set(direction);
    this.reason = '';
    this.note = '';
    this.error.set(null);
  }

  chooseCategory(category: Option | null) {
    this.category.set(category);
    this.chooseProduct(null);
  }

  chooseProduct(product: Option | null) {
    this.productRequest?.unsubscribe();
    this.product.set(product);
    this.stock.set(null);
    this.quantity.set(null);
    this.error.set(null);
    if (product) {
      this.productRequest = this.api.get<Product>('/productos/' + product.value).pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: result => this.stock.set(result),
        error: error => this.error.set(apiError(error)),
      });
    }
  }

  fieldError(field: string) { return this.error()?.field === field ? this.error()?.message ?? '' : ''; }

  submit() {
    if (this.saving()) return;
    this.error.set(null);
    if (!this.category()) return this.invalid('category_id', 'Selecciona una categoría.');
    if (!this.stock()) return this.invalid('product_id', 'Selecciona un producto.');
    if (this.kind() === 'entrada' && !this.supplier()) return this.invalid('supplier_id', 'Selecciona un proveedor.');
    if (this.kind() === 'ajuste' && !this.direction()) return this.invalid('direction', 'Elige si deseas sumar o restar.');
    const quantity = this.quantity();
    if (quantity === null || !Number.isFinite(quantity) || quantity <= 0) {
      return this.invalid('quantity', 'Ingresa una cantidad mayor que cero.');
    }
    if (!this.stock()?.unit.decimal_allowed && !Number.isInteger(quantity)) {
      return this.invalid('quantity', 'Esta unidad admite cantidades enteras.');
    }
    if ((this.projected() ?? 0) < 0) {
      return this.invalid('quantity', 'La cantidad supera el stock disponible.');
    }
    if (this.kind() === 'ajuste' && !this.reason) return this.invalid('reason', 'Selecciona un motivo.');
    if (this.kind() === 'ajuste' && this.reason === 'Otro motivo' && !this.note.trim()) {
      return this.invalid('note', 'Describe brevemente el motivo.');
    }
    this.saving.set(true);
    this.busyChange.emit(true);
    this.api.post('/movimientos', {
      kind: this.kind(), category_id: Number(this.category()?.value), product_id: this.stock()?.id,
      supplier_id: this.supplier() ? Number(this.supplier()?.value) : null, quantity,
      direction: this.direction() || null, reason: this.reason || null,
      note: this.reason === 'Otro motivo' ? this.note.trim() : null,
    }).pipe(finalize(() => { this.saving.set(false); this.busyChange.emit(false); }), takeUntilDestroyed(this.destroy)).subscribe({
      next: () => this.saved.emit(),
      error: error => {
        const problem = apiError(error);
        if (problem.code === 'insufficient_stock' && problem.stock !== undefined) {
          this.stock.update(row => row ? { ...row, stock: problem.stock! } : null);
        }
        this.error.set(problem);
      },
    });
  }

  private invalid(field: string, message: string) { this.error.set({ field, message }); }
}

