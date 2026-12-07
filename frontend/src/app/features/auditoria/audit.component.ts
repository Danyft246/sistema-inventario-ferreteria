import { Component, inject, signal } from '@angular/core';
import { map, of } from 'rxjs';
import { Account, Audit, Option } from '../../core/models/dtos/inventory';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { dateEnd, dateStart, dateTime } from '../../shared/format';
import { ListState } from '../../shared/list-state';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { PickerComponent } from '../../shared/picker/picker.component';

@Component({
 selector: 'inv-audit', imports: [ModalComponent, PaginationComponent, PickerComponent],
 templateUrl: './audit.component.html', styleUrl: './audit.component.css',
})
export class AuditComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly list = new ListState<Audit>(this.api, '/auditoria', { sort: 'recent' });
  readonly selected = signal<Audit | null>(null);
  readonly actor = signal<Option | null>(null);
  readonly dateStart = dateStart;
  readonly dateEnd = dateEnd;
  readonly dateTime = dateTime;
  readonly areas: Record<string, string> = {
    productos: 'Productos', categorias: 'Categorías', proveedores: 'Proveedores', cuentas: 'Cuentas', perfil: 'Mi perfil',
  };
  readonly actions: Record<string, string> = {
    creacion: 'Creación', edicion: 'Edición', activacion: 'Activación', desactivacion: 'Desactivación', contrasena: 'Cambio de contraseña',
  };
  readonly fields: Record<string, string> = {
    name: 'Nombre', username: 'Usuario', first_name: 'Nombres', last_name: 'Apellidos', category_id: 'Categoría',
    unit_id: 'Unidad de medida', price: 'Precio de venta', stock_minimum: 'Stock mínimo', description: 'Descripción',
    active: 'Estado', ruc: 'RUC', address: 'Dirección', contact: 'Persona de contacto', phone: 'Teléfono', email: 'Correo electrónico',
  };
  readonly areaOptions = Object.entries(this.areas);
  readonly actionOptions = Object.entries(this.actions);

  readonly findActors = (q: string) => {
    const admin = this.auth.account();
    const options: Option[] = admin && [admin.username, admin.first_name, admin.last_name].some(value => value.toLowerCase().includes(q.toLowerCase()))
      ? [{ value: String(admin.id), label: admin.first_name + ' ' + admin.last_name, subtitle: admin.username }] : [];
    if (!admin) return of(options);
    return this.api.list<Account>('/empleados', { q, size: 50 }).pipe(map(result => [
      ...options,
      ...result.items.map(account => ({ value: String(account.id), label: account.first_name + ' ' + account.last_name, subtitle: account.username })),
    ]));
  };

  chooseActor(option: Option | null) {
    this.actor.set(option);
    this.list.filter('actor_id', option?.value);
  }
  entries(row: Audit) { return Object.entries(row.changes); }
  display(value: unknown): string {
    if (value == null || value === '') return '—';
    return typeof value === 'boolean' ? value ? 'Activo' : 'Inactivo' : String(value);
  }
}

