import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { InventoryService } from './inventory.service';
import { StorageService } from './storage.service';

describe('Inventario local', () => {
  let inventory: InventoryService;
  let auth: AuthService;
  let storage: StorageService;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    inventory = TestBed.inject(InventoryService);
    auth = TestBed.inject(AuthService);
    storage = TestBed.inject(StorageService);
    auth.login('administrador', '12345678');
  });
  it('conserva la sesión y los registros al recargar el almacenamiento', () => {
    inventory.save('categories', { id: 0, name: 'Pinturas', description: 'Pinturas y accesorios' });
    const reloaded = new StorageService();
    expect(reloaded.state().session).toBe(1);
    expect(reloaded.state().categories.some((c) => c['name'] === 'Pinturas')).toBe(true);
  });
  it('rechaza una salida superior al stock y no guarda cambios parciales', () => {
    expect(() =>
      inventory.save('movements', { id: 0, productId: 1, type: 'Salida', quantity: 100 }),
    ).toThrow('Stock insuficiente');
    expect(storage.state().products[0]['stock']).toBe(14);
    expect(storage.state().movements.length).toBe(0);
  });
  it('registra stock anterior, saldo y responsable de una entrada', () => {
    inventory.save('movements', {
      id: 0,
      productId: 1,
      type: 'Entrada',
      quantity: 3,
      reason: 'Reposición',
    });
    expect(storage.state().products[0]['stock']).toBe(17);
    expect(storage.state().movements[0]).toMatchObject({
      before: 14,
      after: 17,
      userId: 1,
      quantity: 3,
    });
    expect(storage.state().audit[0]['action']).toBe('REGISTRAR ENTRADA');
  });
  it('impide desactivar una categoría que tiene productos activos', () => {
    expect(() => inventory.toggle('categories', storage.state().categories[0])).toThrow(
      'productos activos',
    );
  });
  it('permite reactivar un producto conservando su historial', () => {
    const product = storage.state().products[0];
    inventory.toggle('products', product);
    expect(storage.state().products[0]['active']).toBe(false);
    inventory.toggle('products', storage.state().products[0]);
    expect(storage.state().products[0]['active']).toBe(true);
    expect(storage.state().products[0]['stock']).toBe(14);
  });
  it('restringe al encargado y permite sus entradas y salidas', () => {
    inventory.save('users', {
      id: 0,
      name: 'Empleado de prueba',
      username: 'empleado',
      password: '87654321',
    });
    auth.logout();
    auth.login('empleado', '87654321');
    expect(auth.admin()).toBe(false);
    expect(() => inventory.save('categories', { id: 0, name: 'Prohibida' })).toThrow(
      'administrador',
    );
    expect(() =>
      inventory.save('movements', {
        id: 0,
        productId: 1,
        type: 'Ajuste',
        quantity: 3,
        reason: 'Prueba',
      }),
    ).toThrow('administrador');
    inventory.save('movements', { id: 0, productId: 1, type: 'Salida', quantity: 2 });
    expect(storage.state().products[0]['stock']).toBe(12);
    expect(storage.state().movements[0]['userId']).toBe(2);
  });
  it('protege la única cuenta administrativa y las contraseñas de empleados', () => {
    expect(() => inventory.toggle('users', storage.state().users[0])).toThrow('protegida');
    inventory.save('users', {
      id: 0,
      name: 'Empleado',
      username: 'empleado',
      password: '87654321',
    });
    auth.login('empleado', '87654321');
    expect(() => auth.changePassword('87654321', 'abcdefgh')).toThrow('administrador');
  });
});
