import { EntityTable } from '../../shared/components/entity-table/entity-table';
import { PageConfig } from '../../core/models/inventory.model';
import { Component } from '@angular/core';
@Component({
  selector: 'app-products',
  standalone: true,
  imports: [EntityTable],
  templateUrl: './products.html',
  styleUrl: './products.scss',
})
export class Products {
  config: PageConfig = {
    entity: 'products',
    title: 'Productos',
    description: 'Consulta existencias, alertas y estado de cada artículo.',
    singular: 'producto',
    columns: [
      { key: 'code', label: 'Código' },
      { key: 'name', label: 'Producto' },
      { key: 'category', label: 'Categoría' },
      { key: 'stock', label: 'Stock' },
      { key: 'unit', label: 'Unidad' },
      { key: 'minimum', label: 'Mínimo' },
      { key: 'status', label: 'Estado' },
    ],
  };
}
