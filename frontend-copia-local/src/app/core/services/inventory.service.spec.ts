import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { AuthService } from './auth.service';
import { InventoryService } from './inventory.service';
import { StorageService, initialState } from './storage.service';
import { hashPassword } from '../security/password';

describe('Copia independiente con nuevas funciones', () => {
  let inv: InventoryService;
  let auth: AuthService;
  let store: StorageService;
  beforeEach(async () => {
    vi.stubGlobal('crypto', webcrypto);
    localStorage.clear();
    TestBed.configureTestingModule({});
    inv = TestBed.inject(InventoryService);
    auth = TestBed.inject(AuthService);
    store = TestBed.inject(StorageService);
    await auth.login('administrador', '12345678');
  });
  const product = (extra = {}) => ({
    id: 0,
    name: 'Taladro',
    code: 'HER-002',
    categoryId: 1,
    supplierId: 1,
    unit: 'Unidad',
    minimum: 2,
    initialStock: 5,
    ...extra,
  });
  const user = (extra = {}) => ({
    id: 0,
    name: 'Empleado',
    username: 'empleado',
    password: '87654321',
    passwordConfirm: '87654321',
    role: 'ENCARGADO',
    active: true,
    ...extra,
  });

  it('guarda saldo inicial, responsable y contadores derivados sin recarga', async () => {
    const id = (await inv.save('products', product())).id;
    expect(inv.rows('products').find((p) => p.id === id)).toMatchObject({
      stock: 5,
      status: 'Disponible',
      availability: 'Activo',
    });
    expect(store.state().movements[0]).toMatchObject({
      productId: id,
      quantity: 5,
      before: 0,
      after: 5,
      reason: 'Stock inicial',
      userId: 1,
    });
    expect(inv.rows('categories')[0]['count']).toBe(2);
    expect(inv.rows('suppliers')[0]['count']).toBe(4);
    expect(new StorageService().state().products.length).toBe(4);
  });
  it('rechaza código duplicado, números negativos, campos vacíos y vínculos inválidos', async () => {
    for (const extra of [
      { code: 'her-001' },
      { minimum: -1 },
      { minimum: '' },
      { initialStock: -2 },
      { categoryId: 999 },
      { supplierId: 999 },
      { name: '  ' },
    ])
      await expect(inv.save('products', product(extra))).rejects.toThrow();
    expect(store.state().products.length).toBe(3);
  });
  it('editar producto conserva saldo, pero recalcula alerta y referencias por ID', async () => {
    const id = (await inv.save('products', product())).id;
    const row = inv.rows('products').find((p) => p.id === id)!;
    await inv.save('products', { ...row, minimum: 10, stock: 999, initialStock: 999 });
    expect(inv.rows('products').find((p) => p.id === id)).toMatchObject({
      stock: 5,
      status: 'Stock bajo',
    });
    expect(store.state().movements.length).toBe(3);
    const category = store.state().categories[0];
    await inv.save('categories', { ...category, name: 'Herramientas nuevas' });
    expect(inv.rows('products').find((p) => p.id === id)?.['category']).toBe('Herramientas nuevas');
    await expect(inv.save('categories', { ...category, active: false })).rejects.toThrow(
      '2 productos activos',
    );
    expect(() => inv.toggle('categories', category)).toThrow('2 productos activos');
  });
  it('mantiene estado de stock separado de actividad y no elimina historial', async () => {
    inv.toggle('products', store.state().products[0]);
    expect(inv.rows('products')[0]).toMatchObject({
      status: 'Disponible',
      availability: 'Desactivado',
    });
    await expect(
      inv.save('movements', { id: 0, productId: 1, type: 'Entrada', quantity: 2 }),
    ).rejects.toThrow();
    inv.toggle('products', store.state().products[0]);
    expect(store.state().products[0]['stock']).toBe(14);
    expect(store.state().movements.length).toBe(2);
  });
  it('valida proveedor, cuenta productos y conserva vínculo al desactivarlo', async () => {
    const supplier = store.state().suppliers[0];
    await expect(inv.save('suppliers', { ...supplier, ruc: 'a' })).rejects.toThrow('11 dígitos');
    await expect(inv.save('suppliers', { ...supplier, phone: '123' })).rejects.toThrow('9 dígitos');
    await expect(inv.save('suppliers', { ...supplier, email: 'no' })).rejects.toThrow('correo');
    await expect(inv.save('suppliers', { ...supplier, id: 0 })).rejects.toThrow('RUC ya existe');
    await inv.save('suppliers', {
      ...supplier,
      name: 'Proveedor renombrado',
      ruc: '20987654321',
      active: false,
    });
    expect(inv.rows('products')[0]['supplier']).toBe('Proveedor renombrado');
    expect(inv.rows('products')[0]['supplierRuc']).toBe('20987654321');
    expect(inv.fields('products').find((f) => f.key === 'supplierId')?.options).toHaveLength(0);
    await expect(inv.save('products', product())).rejects.toThrow('proveedor activo');
    await inv.save('products', { ...inv.rows('products')[0], name: 'Martillo editado' });
    expect(store.state().products[0]['supplierId']).toBe(1);
  });
  it('crea cuentas con hash, sin texto plano, confirmación ni hash en la tabla', async () => {
    await inv.save('users', user());
    const persisted = localStorage.getItem('ferrocontrol_copia_cambios_v1')!;
    for (const account of JSON.parse(persisted).users) {
      expect(account).not.toHaveProperty('password');
      expect(account).not.toHaveProperty('passwordConfirm');
      expect(account.passwordHash).toMatch(/^pbkdf2\$/);
    }
    expect(store.state().users[0].passwordHash).toContain('pbkdf2$');
    expect(inv.rows('users')[0]['passwordHash']).toBeUndefined();
    await auth.login('empleado', '87654321');
    expect(auth.admin()).toBe(false);
    await expect(inv.save('categories', { id: 0, name: 'Prohibida' })).rejects.toThrow(
      'administrador',
    );
    await expect(
      inv.save('movements', { id: 0, productId: 1, type: 'Ajuste', quantity: 3, reason: 'Conteo' }),
    ).rejects.toThrow('administrador');
    await inv.save('movements', { id: 0, productId: 1, type: 'Salida', quantity: 2 });
    expect(store.state().movements[0]['userId']).toBe(2);
    expect(inv.rows('movements')[0]['user']).toBe('Empleado');
    await expect(auth.changePassword('87654321', 'abcdefgh')).rejects.toThrow('administrador');
  });
  it('rechaza usuarios con espacios, duplicados, contraseñas cortas o distintas', async () => {
    for (const extra of [
      { username: 'con espacio' },
      { username: 'ADMINISTRADOR' },
      { password: 'corta' },
      { passwordConfirm: 'distinta' },
      { role: 'OTRO' },
    ])
      await expect(inv.save('users', user(extra))).rejects.toThrow();
    expect(store.state().users.length).toBe(1);
  });
  it('edita nombre, rol, estado y clave sin revelar ni exigir la clave anterior', async () => {
    const id = (await inv.save('users', user())).id;
    const row = inv.rows('users').find((u) => u.id === id)!;
    await inv.save('users', {
      ...row,
      role: 'ADMINISTRADOR',
      name: 'Segundo admin',
      password: '',
      passwordConfirm: '',
    });
    await auth.login('empleado', '87654321');
    expect(auth.admin()).toBe(true);
    await auth.login('administrador', '12345678');
    await inv.save('users', {
      ...inv.rows('users').find((u) => u.id === id)!,
      active: false,
      password: 'NuevaClave123',
      passwordConfirm: 'NuevaClave123',
    });
    await expect(auth.login('empleado', 'NuevaClave123')).rejects.toThrow('desactivada');
    inv.toggle(
      'users',
      store.state().users.find((u) => u.id === id)!,
    );
    await expect(auth.login('empleado', '87654321')).rejects.toThrow();
    await auth.login('empleado', 'NuevaClave123');
    expect(auth.user()?.name).toBe('Segundo admin');
  });
  it('impide autodesactivación y democión del último administrador', async () => {
    const first = inv.rows('users')[0];
    expect(() => inv.toggle('users', first)).toThrow();
    await expect(inv.save('users', { ...first, active: false })).rejects.toThrow();
    await expect(inv.save('users', { ...first, role: 'ENCARGADO' })).rejects.toThrow(
      'administrador activo',
    );
    await inv.save('users', user({ role: 'ADMINISTRADOR' }));
    await inv.save('users', { ...first, role: 'ENCARGADO' });
    expect(auth.admin()).toBe(false);
    await auth.login('empleado', '87654321');
    expect(auth.admin()).toBe(true);
  });
  it('revierte operaciones inválidas o fallos de almacenamiento', async () => {
    const initial = structuredClone(store.state());
    await expect(
      inv.save('movements', { id: 0, productId: 1, type: 'Salida', quantity: 999 }),
    ).rejects.toThrow('Stock insuficiente');
    expect(store.state()).toEqual(initial);
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Sin espacio');
    });
    await expect(inv.save('products', product())).rejects.toThrow('No se pudo guardar');
    expect(store.state()).toEqual(initial);
    spy.mockRestore();
  });
  it('migra claves anteriores de esta copia sin tocar la versión original', async () => {
    const s = initialState();
    s.users[0]['password'] = 'ClaveAntigua123';
    Reflect.deleteProperty(s.users[0], 'passwordHash');
    localStorage.setItem('ferrocontrol_local_v2', 'original intacto');
    localStorage.setItem('ferrocontrol_copia_cambios_v1', JSON.stringify(s));
    const migrated = new StorageService();
    await migrated.ready;
    expect(localStorage.getItem('ferrocontrol_copia_cambios_v1')).not.toContain('ClaveAntigua123');
    expect(localStorage.getItem('ferrocontrol_local_v2')).toBe('original intacto');
    const a = await hashPassword('misma');
    const b = await hashPassword('misma');
    expect(a).not.toBe(b);
  });
});
