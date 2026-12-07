import { Component, inject, signal } from '@angular/core';
import { Movement, Option, Reason } from '../../../core/models/dtos/inventory';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { LookupsService } from '../../../core/services/lookups.service';
import { amount, dateEnd, dateStart, dateTime } from '../../../shared/format';
import { IconComponent } from '../../../shared/icon/icon.component';
import { ListState } from '../../../shared/list-state';
import { ModalComponent } from '../../../shared/modal/modal.component';
import { MovementTableComponent } from '../../../shared/movement-table/movement-table.component';
import { PaginationComponent } from '../../../shared/pagination/pagination.component';
import { PickerComponent } from '../../../shared/picker/picker.component';
import { MovementFormComponent } from '../movement-form/movement-form.component';

@Component({
 selector: 'inv-movements', imports: [IconComponent, ModalComponent, MovementFormComponent, MovementTableComponent, PaginationComponent, PickerComponent],
 templateUrl: './movements.component.html', styleUrl: './movements.component.css',
})
export class MovementsComponent {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly findProducts = inject(LookupsService).products;
  readonly list = new ListState<Movement>(this.api, '/movimientos', { sort: 'recent' });
  readonly product = signal<Option | null>(null);
  readonly selected = signal<Movement | null>(null);
  readonly creating = signal(false);
  readonly notice = signal('');
  readonly busy = signal(false);
  readonly reasons = signal<Reason[]>([]);
  readonly dateStart = dateStart;
  readonly dateEnd = dateEnd;
  readonly dateTime = dateTime;
  readonly amount = amount;

  constructor() {
    this.api.get<Reason[]>('/motivos-ajuste').subscribe({ next: rows => this.reasons.set(rows), error: () => {} });
  }

  pick(option: Option | null) {
    this.product.set(option);
    this.list.filter('product_id', option?.value);
  }
  kind(value: string) {
    this.list.filter('kind', value);
    this.list.filter('reason', null);
    this.list.filter('losses', null);
  }
  losses(value: boolean) {
    this.list.filter('reason', null);
    this.list.filter('losses', value || null);
  }
  saved() {
    this.creating.set(false);
    this.list.refresh();
    this.notice.set('Movimiento registrado.');
  }
}

