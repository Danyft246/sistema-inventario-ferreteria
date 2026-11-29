import { EntityTable } from '../../shared/components/entity-table/entity-table';
import { PageConfig } from '../../core/models/inventory.model';
import { Component } from '@angular/core';
@Component({
  selector: 'app-audit',
  standalone: true,
  imports: [EntityTable],
  templateUrl: './audit.html',
  styleUrl: './audit.scss',
})
export class Audit {
  config: PageConfig = {
    entity: 'audit',
    title: 'Auditoría',
    description: 'Trazabilidad de las acciones relevantes del sistema.',
    singular: 'registro',
    columns: [
      { key: 'date', label: 'Fecha y hora' },
      { key: 'user', label: 'Responsable' },
      { key: 'action', label: 'Acción' },
      { key: 'detail', label: 'Detalle' },
    ],
  };
}
