import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'inv-pagination', templateUrl: './pagination.component.html', styleUrl: './pagination.component.css',
})
export class PaginationComponent {
  readonly page = input.required<number>();
  readonly size = input.required<number>();
  readonly total = input.required<number>();
  readonly pageChange = output<number>();
  readonly sizeChange = output<number>();
  readonly last = computed(() => Math.max(1, Math.ceil(this.total() / this.size())));
}

