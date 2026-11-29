import { Component, Input } from '@angular/core';
@Component({
  selector: 'app-icon',
  standalone: true,
  templateUrl: './icon.html',
  styleUrl: './icon.scss',
})
export class Icon {
  @Input() name = 'box';
  readonly paths: Record<string, string> = {
    dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    box: 'M3 7h18v4H3z M5 11v10h14V11 M8 3h8l5 4H3z M10 15h4',
    category: 'M12 3l4 7H8z M3 14h7v7H3z M17.5 14a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7',
    truck:
      'M3 5h11v12H3z M14 9h4l3 4v4h-7 M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M17 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
    users:
      'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M16 4a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-4',
    movement: 'M4 7h16 M16 3l4 4-4 4 M20 17H4 M8 13l-4 4 4 4',
    history: 'M3 11a9 9 0 1 1 2 7 M3 4v7h7 M12 7v5l3 2',
    shield: 'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6',
    user: 'M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2 M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    wrench: 'M14 6a5 5 0 0 0-6 6L3 17a3 3 0 0 0 4 4l5-5a5 5 0 0 0 6-6l-3 3-4-4z',
    search: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15 M16 16l5 5',
    edit: 'M15 5l4 4 M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z',
    more: 'M12 4v.01 M12 12v.01 M12 20v.01',
    close: 'M6 6l12 12 M6 18L18 6',
    plus: 'M12 5v14 M5 12h14',
    up: 'M12 20V4 M5 11l7-7 7 7',
    down: 'M12 4v16 M5 13l7 7 7-7',
    arrow: 'M4 12h16 M14 6l6 6-6 6',
    alert: 'M12 3l10 18H2z M12 9v5 M12 18v.01',
    check: 'M5 12l4 4L19 6',
    lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    menu: 'M3 6h18 M3 12h18 M3 18h18',
    power: 'M12 2v10 M6 5a9 9 0 1 0 12 0',
    refresh: 'M20 7a9 9 0 1 0 1 9 M20 2v6h-6',
    logout: 'M10 3H4v18h6 M10 12h11 M17 8l4 4-4 4',
  };
}
