import { EntityTable } from '../../shared/components/entity-table/entity-table';
import { PageConfig } from '../../core/models/inventory.model';
import { Component } from '@angular/core';
@Component({
  selector: 'app-suppliers',
  standalone: true,
  imports: [EntityTable],
  templateUrl: './suppliers.html',
  styleUrl: './suppliers.scss',
})
export class Suppliers {
  config: PageConfig = {
    entity: 'suppliers',
    title: 'Proveedores',
    description: 'Directorio de proveedores, del más reciente al más antiguo.',
    singular: 'proveedor',
    columns: [
      { key: 'name', label: 'Proveedor' },
      { key: 'ruc', label: 'RUC' },
      { key: 'count', label: 'Productos' },
      { key: 'email', label: 'Correo' },
      { key: 'phone', label: 'Teléfono' },
      { key: 'date', label: 'Registro' },
      { key: 'status', label: 'Estado' },
    ],
  };
}
