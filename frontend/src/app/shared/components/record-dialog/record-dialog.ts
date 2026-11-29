import { inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Field } from '../../../core/models/inventory.model';
import { Component } from '@angular/core';
@Component({
  selector: 'app-record-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatInputModule, MatSelectModule],
  templateUrl: './record-dialog.html',
  styleUrl: './record-dialog.scss',
})
export class RecordDialog {
  data = inject<{ title: string; fields: Field[]; value: any; save: (value: any) => void }>(
    MAT_DIALOG_DATA,
  );
  ref = inject(MatDialogRef<RecordDialog>);
  value = { ...this.data.value };
  error = '';
  save() {
    try {
      this.data.save(this.value);
      this.ref.close(true);
    } catch (e) {
      this.error = (e as Error).message;
    }
  }
}
