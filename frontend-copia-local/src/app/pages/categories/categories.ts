import { EntityTable } from '../../shared/components/entity-table/entity-table';
import { PageConfig } from '../../core/models/inventory.model';
import { Component } from '@angular/core';
@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [EntityTable],
  templateUrl: './categories.html',
  styleUrl: './categories.scss',
})
export class Categories {
  config: PageConfig = {
    entity: 'categories',
    title: 'Categorías',
    description: 'Organiza los productos y controla qué categorías están disponibles.',
    singular: 'categoría',
    columns: [
      { key: 'name', label: 'Categoría' },
      { key: 'description', label: 'Descripción' },
      { key: 'count', label: 'Productos activos' },
      { key: 'status', label: 'Estado' },
    ],
  };
}
