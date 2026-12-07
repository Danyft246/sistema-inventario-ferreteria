import { Component, input, output } from '@angular/core';
import { Movement } from '../../core/models/dtos/inventory';
import { amount, dateTime } from '../format';

@Component({
 selector: 'inv-movement-table', templateUrl: './movement-table.component.html', styleUrl: './movement-table.component.css',
})
export class MovementTableComponent {
  readonly rows = input.required<Movement[]>();
  readonly showProduct = input(true);
  readonly details = input(false);
  readonly selected = output<Movement>();
  readonly amount = amount;
  readonly dateTime = dateTime;
  label(row: Movement) { return row.opening ? 'Stock inicial' : { entrada: 'Entrada', salida: 'Salida', ajuste: 'Ajuste' }[row.kind]; }
}

