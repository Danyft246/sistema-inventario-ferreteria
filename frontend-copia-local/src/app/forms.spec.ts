import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { By } from '@angular/platform-browser';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { routes } from './app.routes';
import { AuthService } from './core/services/auth.service';
import { InventoryService } from './core/services/inventory.service';
import { RecordEditor } from './core/services/record-editor.service';
import { EntityTable } from './shared/components/entity-table/entity-table';

describe('Formularios, filtros y accesos de la copia', () => {
  beforeEach(async () => {
    vi.stubGlobal('crypto', webcrypto);
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    await TestBed.inject(AuthService).login('administrador', '12345678');
  });
  afterEach(() => TestBed.inject(MatDialog).closeAll());
  it('reutiliza el formulario, presenta errores por campo y registra stock inicial', async () => {
    const ref = TestBed.inject(RecordEditor).open('products');
    const dialog = ref.componentInstance;
    expect(dialog.data.title).toBe('Nuevo producto');
    expect(dialog.data.submitLabel).toBe('Guardar producto');
    await dialog.save();
    expect(dialog.errors['name']).toBeTruthy();
    expect(dialog.errors['code']).toBeTruthy();
    dialog.value = {
      id: 0,
      name: 'Destornillador',
      code: 'REV-TEST',
      categoryId: 1,
      supplierId: 1,
      minimum: 2,
      initialStock: 3,
    };
    await dialog.save();
    const inv = TestBed.inject(InventoryService);
    const row = inv.rows('products').find((p) => p['code'] === 'REV-TEST')!;
    expect(row['stock']).toBe(3);
    const editing = TestBed.inject(RecordEditor).open('products', row).componentInstance;
    expect(editing.data.title).toBe('Editar producto');
    expect(editing.data.submitLabel).toBe('Guardar cambios');
    expect(editing.value['name']).toBe('Destornillador');
    expect(
      editing.data.fields.some((f) => ['stock', 'initialStock', 'status'].includes(f.key)),
    ).toBe(false);
  });
  it('avisa cuando un filtro oculta el producto recién registrado', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/productos');
    const table = harness.routeDebugElement!.query(By.directive(EntityTable))
      .componentInstance as EntityTable;
    table.search = 'NO_COINCIDE';
    const spy = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
    table.open();
    const ref = TestBed.inject(MatDialog).openDialogs[0];
    ref.componentInstance.value = {
      id: 0,
      name: 'Llave',
      code: 'LLA-001',
      categoryId: 1,
      supplierId: 1,
      minimum: 0,
    };
    await ref.componentInstance.save();
    await harness.fixture.whenStable();
    expect(ref.componentInstance.errors).toEqual({});
    expect(ref.componentInstance.error).toBe('');
    await expect.poll(() => spy.mock.calls.length).toBeGreaterThan(0);
    expect(spy).toHaveBeenCalledWith(
      expect.stringContaining('Los filtros actuales lo ocultan'),
      'Cerrar',
      expect.anything(),
    );
    expect(table.rows()).toHaveLength(0);
    expect(table.inv.rows('products')).toHaveLength(4);
  });
  it('abre historial por producto y preselecciona el producto al registrar movimiento', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/productos');
    const table = harness.routeDebugElement!.query(By.directive(EntityTable))
      .componentInstance as EntityTable;
    const row = table.inv.rows('products')[1];
    table.movement(row);
    expect(TestBed.inject(MatDialog).openDialogs[0].componentInstance.value['productId']).toBe(
      row.id,
    );
    TestBed.inject(MatDialog).closeAll();
    await harness.navigateByUrl('/movimientos?producto=2');
    const history = harness.routeDebugElement!.query(By.directive(EntityTable))
      .componentInstance as EntityTable;
    expect(history.rows()).toHaveLength(1);
    expect(history.rows()[0]['productId']).toBe(2);
    expect(TestBed.inject(Router).url).toBe('/movimientos?producto=2');
  });
  it('edita cuentas sin colocar contraseñas ni hashes anteriores en el formulario', () => {
    const inv = TestBed.inject(InventoryService);
    const ref = TestBed.inject(RecordEditor).open('users', inv.rows('users')[0]);
    const value = ref.componentInstance.value;
    expect(value['password']).toBe('');
    expect(value['passwordConfirm']).toBe('');
    expect(value['passwordHash']).toBeUndefined();
    expect(ref.componentInstance.data.fields.find((f) => f.key === 'password')?.required).toBe(
      false,
    );
  });
});
