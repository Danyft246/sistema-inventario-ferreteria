import { Input } from '@angular/core';
import { Component } from '@angular/core';
@Component({
  selector: 'app-stock-badge',
  standalone: true,
  templateUrl: './stock-badge.html',
  styleUrl: './stock-badge.scss',
})
export class StockBadge {
  @Input() value = '';
}
