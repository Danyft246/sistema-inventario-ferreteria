import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Entity, RecordData } from '../models/inventory.model';
import { InventoryService } from './inventory.service';
import { RecordDialog } from '../../shared/components/record-dialog/record-dialog';
@Injectable({ providedIn: 'root' })
export class RecordEditor {
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  private inv = inject(InventoryService);
  open(entity: Entity, row?: RecordData, preset: Partial<RecordData> = {}) {
    const singular: Record<Entity, string> = {
      products: 'producto',
      categories: 'categoría',
      suppliers: 'proveedor',
      users: 'usuario',
      movements: 'movimiento',
      audit: 'registro',
    };
    const noun = singular[entity];
    const title = row
      ? 'Editar ' + noun
      : entity === 'categories'
        ? 'Nueva categoría'
        : entity === 'products' || entity === 'suppliers'
          ? 'Nuevo ' + noun
          : 'Registrar ' + noun;
    const submitLabel = row
      ? 'Guardar cambios'
      : entity === 'products'
        ? 'Guardar producto'
        : entity === 'users'
          ? 'Guardar usuario'
          : entity === 'movements'
            ? 'Registrar movimiento'
            : 'Guardar ' + noun;
    // Nunca copiar el hash ni una contraseña existente al formulario.
    const value = row
      ? { ...row, password: '', passwordConfirm: '' }
      : {
          id: 0,
          active: true,
          role: 'ENCARGADO',
          initialStock: 0,
          minimum: 0,
          unit: 'Unidad',
          type: 'Entrada',
          quantity: 1,
          ...preset,
        };
    const ref = this.dialog.open(RecordDialog, {
      width: '600px',
      maxWidth: '95vw',
      data: {
        title,
        submitLabel,
        value,
        fields: this.inv.fields(entity, row),
        save: (d: RecordData) => this.inv.save(entity, d),
      },
    });
    ref.afterClosed().subscribe((saved) => {
      if (saved)
        this.snack.open(
          row
            ? 'Cambios guardados correctamente'
            : entity === 'products'
              ? 'Producto registrado correctamente'
              : noun.charAt(0).toUpperCase() + noun.slice(1) + ' registrado correctamente',
          'Cerrar',
          { duration: 5000 },
        );
    });
    return ref;
  }
}
