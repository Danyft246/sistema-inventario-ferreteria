import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

let nextModalId = 0;
@Component({
  selector: 'inv-modal', imports: [IconComponent],
  templateUrl: './modal.component.html', styleUrl: './modal.component.css',
})
export class ModalComponent {
  readonly title = input.required<string>();
  readonly wide = input(false);
  readonly closeDisabled = input(false);
  readonly closed = output();
  readonly id = 'dialog-title-' + ++nextModalId;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  close(event?: Event) {
    event?.preventDefault();
    if (this.closeDisabled()) return;
    this.dialog().nativeElement.close();
    this.closed.emit();
  }
}

