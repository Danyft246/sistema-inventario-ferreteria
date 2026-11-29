import { EntityTable } from '../../shared/components/entity-table/entity-table';
import { PageConfig } from '../../core/models/inventory.model';
import { Component } from '@angular/core';
@Component({
  selector: 'app-movements',
  standalone: true,
  imports: [EntityTable],
  templateUrl: './movements.html',
  styleUrl: './movements.scss',
})
export class Movements {
  config: PageConfig = {
    entity: 'movements',
    title: 'Movimientos',
    description:
      'Entradas, salidas y ajustes con su responsable. Los registros se conservan sin edición.',
    singular: 'movimiento',
    columns: [
      { key: 'date', label: 'Fecha y hora' },
      { key: 'product', label: 'Producto' },
      { key: 'type', label: 'Operación' },
      { key: 'quantity', label: 'Cantidad' },
      { key: 'after', label: 'Saldo' },
      { key: 'user', label: 'Responsable' },
      { key: 'reason', label: 'Motivo' },
    ],
  };
}
