import { Component, computed, effect, input, output, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { Option } from '../../core/models/dtos/inventory';
import { IconComponent } from '../icon/icon.component';

let nextPickerId = 0;
@Component({
  selector: 'inv-picker', imports: [IconComponent],
  templateUrl: './picker.component.html', styleUrl: './picker.component.css',
})
export class PickerComponent {
  readonly label = input.required<string>();
  readonly placeholder = input('Buscar…');
  readonly lookup = input.required<(text: string) => Observable<Option[]>>();
  readonly value = input<Option | null>(null);
  readonly disabled = input(false);
  readonly required = input(false);
  readonly error = input('');
  readonly changed = output<Option | null>();
  readonly opened = signal(false);
  readonly query = signal('');
  readonly options = signal<Option[]>([]);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly focused = signal(-1);
  readonly id = 'picker-' + ++nextPickerId;
  readonly display = computed(() => this.opened() ? this.query() : this.value()?.label ?? '');

  constructor() {
    effect(onCleanup => {
      if (!this.opened() || this.disabled()) return;
      const lookup = this.lookup();
      const query = this.query().trim();
      this.loading.set(true);
      this.failed.set(false);
      this.focused.set(-1);
      this.options.set([]);
      let request: Subscription | undefined;
      const timer = setTimeout(() => {
        request = lookup(query).subscribe({
          next: options => { this.options.set(options); this.loading.set(false); },
          error: () => { this.failed.set(true); this.loading.set(false); },
        });
      }, 130);
      onCleanup(() => { clearTimeout(timer); request?.unsubscribe(); });
    });
  }

  open() {
    if (!this.opened()) {
      this.query.set(this.value()?.label ?? '');
      this.opened.set(true);
    }
  }
  type(value: string) {
    this.opened.set(true);
    this.query.set(value);
  }
  choose(value: Option | null) {
    this.opened.set(false);
    this.query.set('');
    this.changed.emit(value);
  }
  key(event: KeyboardEvent) {
    if (event.key === 'Escape' && this.opened()) {
      event.stopPropagation();
      this.opened.set(false);
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.open();
      const target = this.focused() + (event.key === 'ArrowDown' ? 1 : -1);
      this.focused.set(Math.max(0, Math.min(this.options().length - 1, target)));
      document.getElementById(this.id + '-' + this.focused())?.scrollIntoView({ block: 'nearest' });
    }
    if (event.key === 'Enter' && this.opened()) {
      event.preventDefault();
      const choice = this.options()[Math.max(0, this.focused())];
      if (choice) this.choose(choice);
    }
  }
}

