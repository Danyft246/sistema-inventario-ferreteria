import { Input, Output, EventEmitter } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Component } from '@angular/core';
import { Icon } from '../icon/icon';
@Component({
  selector: 'app-search-bar',
  standalone: true,
  imports: [FormsModule, Icon],
  templateUrl: './search-bar.html',
  styleUrl: './search-bar.scss',
})
export class SearchBar {
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();
}
