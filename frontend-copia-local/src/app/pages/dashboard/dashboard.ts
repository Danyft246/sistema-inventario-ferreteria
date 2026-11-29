import { inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InventoryService } from '../../core/services/inventory.service';
import { StockBadge } from '../../shared/components/stock-badge/stock-badge';
import { stockStatus } from '../../shared/utils/format';
import { Component } from '@angular/core';
import { RecordEditor } from '../../core/services/record-editor.service';
import { MatButtonModule } from '@angular/material/button';
import { Icon } from '../../shared/components/icon/icon';
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, StockBadge, MatButtonModule, Icon],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  inv = inject(InventoryService);
  editor = inject(RecordEditor);
  get activeCategories() {
    return this.inv.store.state().categories.filter((c) => c['active']).length;
  }
  status = stockStatus;
  get products() {
    return this.inv.store.state().products.filter((p) => p['active']);
  }
  get low() {
    return this.products.filter((p) => p['stock'] > 0 && p['stock'] <= p['minimum']);
  }
  get empty() {
    return this.products.filter((p) => p['stock'] === 0);
  }
  get recent() {
    return this.inv.rows('movements').slice(0, 5);
  }
}
