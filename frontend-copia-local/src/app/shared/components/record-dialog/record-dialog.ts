import { Component, ViewChild, inject, OnDestroy } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Field, RecordData } from '../../../core/models/inventory.model';
import { ValidationError } from '../../../core/models/validation-error';
import { Icon } from '../icon/icon';
export interface RecordDialogData {
  title: string;
  submitLabel: string;
  fields: Field[];
  value: RecordData;
  save: (value: RecordData) => Promise<RecordData>;
}
@Component({
  selector: 'app-record-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatInputModule, MatSelectModule, Icon],
  templateUrl: './record-dialog.html',
  styleUrl: './record-dialog.scss',
})
export class RecordDialog implements OnDestroy {
  data = inject<RecordDialogData>(MAT_DIALOG_DATA);
  ref = inject(MatDialogRef<RecordDialog>);
  @ViewChild(NgForm) form?: NgForm;
  value = { ...this.data.value };
  error = '';
  errors: Record<string, string> = {};
  busy = false;
  shown: Record<string, boolean> = {};
  timers: Record<string, ReturnType<typeof setTimeout>> = {};
  reveal(key: string) {
    this.shown[key] = !this.shown[key];
    clearTimeout(this.timers[key]);
    if (this.shown[key])
      this.timers[key] = setTimeout(() => {
        this.shown[key] = false;
      }, 4000);
  }
  clear(key: string) {
    delete this.errors[key];
  }
  async save() {
    if (this.busy) return;
    this.errors = {};
    this.error = '';
    this.busy = true;
    this.ref.disableClose = true;
    try {
      const saved = await this.data.save(this.value);
      this.ref.close(saved);
    } catch (e) {
      if (e instanceof ValidationError) {
        this.errors = e.fields;
        for (const key of Object.keys(this.errors)) {
          const control = this.form?.controls[key];
          control?.setErrors({ validation: true });
          control?.markAsTouched();
        }
      } else this.error = (e as Error).message;
    } finally {
      this.busy = false;
      this.ref.disableClose = false;
    }
  }
  ngOnDestroy() {
    Object.values(this.timers).forEach(clearTimeout);
  }
}
