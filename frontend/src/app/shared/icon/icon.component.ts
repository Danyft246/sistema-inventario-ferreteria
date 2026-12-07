import { Component, input } from '@angular/core';

const paths: Record<string, string> = {
 inventory: 'M12 3 3 8v8l9 5 9-5V8l-9-5Zm0 10 9-5m-9 5L3 8m9 5v8M7.5 5.5l9 5',
 categories: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 movements: 'M3 7h16m-4-4 4 4-4 4M21 17H5m4-4-4 4 4 4',
 suppliers: 'M2 5h12v12H2zM14 9h4l4 4v4h-8M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
 audit: 'M8 3h8l4 4v14H4V3h4m0 8h8m-8 5h8m0-13v4h4',
 accounts: 'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m14-6a4 4 0 0 1 4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 0a4 4 0 0 0 0-8',
 profile: 'M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2m-8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
 logout: 'M11 20H4V4h7m4 4 4 4-4 4m-6-4h10',
 menu: 'M4 6h16M4 12h16M4 18h16',
 search: 'M10.8 17.6a6.8 6.8 0 1 0 0-13.6 6.8 6.8 0 0 0 0 13.6Zm5-1.8L21 21',
 plus: 'M12 5v14M5 12h14',
 close: 'm6 6 12 12M18 6 6 18',
 chevron: 'm6 9 6 6 6-6',
 lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4m-4 4v2',
 tool: 'M15 3a5 5 0 0 0-6 6l-6 6a2.8 2.8 0 0 0 4 4l6-6a5 5 0 0 0 6-6l-3 3-3-3 2-4Z',
 gear: 'M10 2h4l.7 3.2 2 .9 2.8-1.5 2.1 3.6-2.4 2v3.6l2.4 2-2.1 3.6-2.8-1.5-2 .9L14 22h-4l-.7-3.2-2-.9-2.8 1.5-2.1-3.6 2.4-2v-3.6l-2.4-2 2.1-3.6 2.8 1.5 2-.9L10 2Z M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
};
@Component({
  selector: 'inv-icon', templateUrl: './icon.component.html', styleUrl: './icon.component.css',
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly size = input(20);
  path() { return paths[this.name()] ?? paths['inventory']; }
}

