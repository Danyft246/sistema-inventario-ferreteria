import { Injectable, inject } from '@angular/core';
import { Entity, Field, RecordData, State } from '../models/inventory.model';
import { ValidationError } from '../models/validation-error';
import { AuthService } from './auth.service';
import { StorageService } from './storage.service';
import { hashPassword } from '../security/password';
import { stockStatus, formatDate } from '../../shared/utils/format';

@Injectable({ providedIn: 'root' })
export class InventoryService {
  readonly store = inject(StorageService);
  readonly auth = inject(AuthService);
  private id(items: RecordData[]): number {
    return Math.max(0, ...items.map((x) => x.id)) + 1;
  }
  private audit(s: State, action: string, detail: string, userId: number): void {
    s.audit.unshift({
      id: this.id(s.audit),
      date: new Date().toISOString(),
      userId,
      action,
      detail,
    });
  }
  rows(entity: Entity): RecordData[] {
    const s = this.store.state();
    if (!this.auth.user()) return [];
    if (entity === 'products')
      return s.products
        .filter((p) => this.auth.admin() || p['active'])
        .map((p) => ({
          ...p,
          category: s.categories.find((c) => c.id === p['categoryId'])?.['name'],
          supplier: s.suppliers.find((v) => v.id === p['supplierId'])?.['name'],
          supplierRuc: s.suppliers.find((v) => v.id === p['supplierId'])?.['ruc'],
          status: stockStatus(p),
          availability: p['active'] ? 'Activo' : 'Desactivado',
        }));
    if (entity === 'categories')
      return s.categories
        .filter((c) => this.auth.admin() || c['active'])
        .map((c) => ({
          ...c,
          count: s.products.filter((p) => p['active'] && p['categoryId'] === c.id).length,
          status: c['active'] ? 'Activa' : 'Inactiva',
        }));
    if (entity === 'movements')
      return s.movements.map((m) => ({
        ...m,
        product: s.products.find((p) => p.id === m['productId'])?.['name'],
        user: s.users.find((u) => u.id === m['userId'])?.name,
        date: formatDate(m['date']),
      }));
    if (!this.auth.admin()) return [];
    if (entity === 'audit')
      return s.audit.map((a) => ({
        ...a,
        user: s.users.find((u) => u.id === a['userId'])?.name,
        date: formatDate(a['date']),
      }));
    // Los hashes tampoco se entregan a las tablas ni a los formularios.
    return s[entity].map((r) => {
      const { passwordHash, ...visible } = r;
      return {
        ...visible,
        count: s.products.filter((p) => p['supplierId'] === r.id).length,
        status: r['active'] ? 'Activo' : 'Inactivo',
        roleLabel: r['role'] === 'ADMINISTRADOR' ? 'Administrador' : 'Empleado',
        date: formatDate(r['date']),
      };
    });
  }
  fields(entity: Entity, row?: RecordData): Field[] {
    const name: Field = { key: 'name', label: 'Nombre', required: true };
    const active: Field = {
      key: 'active',
      label: 'Estado',
      type: 'select',
      required: true,
      options: [
        { value: true, label: 'Activo' },
        { value: false, label: 'Inactivo' },
      ],
    };
    if (entity === 'categories')
      return [
        name,
        { key: 'description', label: 'Descripción', maxLength: 255 },
        {
          ...active,
          options: [
            { value: true, label: 'Activa' },
            { value: false, label: 'Inactiva' },
          ],
        },
      ];
    if (entity === 'suppliers')
      return [
        { ...name, label: 'Nombre o razón social' },
        { key: 'ruc', label: 'RUC', required: true, maxLength: 11 },
        { key: 'email', label: 'Correo de contacto', type: 'email', required: true },
        { key: 'phone', label: 'Teléfono', required: true, maxLength: 9 },
        active,
      ];
    if (entity === 'products') {
      const result: Field[] = [
        { ...name, label: 'Nombre del producto' },
        { key: 'brand', label: 'Marca' },
        { key: 'unit', label: 'Unidad de medida' },
        { key: 'code', label: 'Código', required: true },
        {
          key: 'categoryId',
          label: 'Categoría',
          type: 'select',
          required: true,
          options: this.store
            .state()
            .categories.filter((c) => c['active'] || c.id === row?.['categoryId'])
            .map((c) => ({
              value: c.id,
              label: c['name'] + (c['active'] ? '' : ' (inactiva actual)'),
            })),
        },
        {
          key: 'supplierId',
          label: 'Proveedor',
          type: 'select',
          required: true,
          options: this.store
            .state()
            .suppliers.filter((p) => p['active'] || p.id === row?.['supplierId'])
            .map((p) => ({
              value: p.id,
              label: p['name'] + (p['active'] ? '' : ' (inactivo actual)'),
            })),
        },
        { key: 'minimum', label: 'Stock mínimo', type: 'number', min: 0, required: true },
        { key: 'location', label: 'Ubicación' },
        { key: 'description', label: 'Descripción', maxLength: 255 },
      ];
      if (!row)
        result.splice(6, 0, {
          key: 'initialStock',
          label: 'Existencias iniciales',
          type: 'number',
          min: 0,
        });
      return result;
    }
    if (entity === 'users')
      return [
        { key: 'username', label: 'Usuario', required: true },
        { ...name, label: 'Nombre completo' },
        {
          key: 'role',
          label: 'Rol',
          type: 'select',
          required: true,
          options: [
            { value: 'ADMINISTRADOR', label: 'Administrador' },
            { value: 'ENCARGADO', label: 'Empleado' },
          ],
        },
        {
          key: 'password',
          label: row ? 'Nueva contraseña (vacío: conservar)' : 'Contraseña',
          type: 'password',
          required: !row,
        },
        { key: 'passwordConfirm', label: 'Confirmar contraseña', type: 'password', required: !row },
        active,
      ];
    if (entity === 'movements')
      return [
        {
          key: 'productId',
          label: 'Producto',
          type: 'select',
          required: true,
          options: this.store
            .state()
            .products.filter((p) => p['active'])
            .map((p) => ({ value: p.id, label: p['name'] + ' · stock ' + p['stock'] })),
        },
        {
          key: 'type',
          label: 'Operación',
          type: 'select',
          required: true,
          options: (this.auth.admin()
            ? ['Entrada', 'Salida', 'Ajuste']
            : ['Entrada', 'Salida']
          ).map((x) => ({ value: x, label: x })),
        },
        {
          key: 'quantity',
          label: 'Cantidad (en ajuste: nuevo stock)',
          type: 'number',
          min: 0,
          required: true,
        },
        { key: 'reason', label: 'Motivo' },
      ];
    return [];
  }
  private validate(entity: Entity, d: RecordData): void {
    const s = this.store.state();
    const errors: Record<string, string> = {};
    for (const f of this.fields(entity, d.id ? d : undefined)) {
      const value = d[f.key];
      if (f.required && (value === undefined || value === null || value === ''))
        errors[f.key] = 'Este campo es obligatorio.';
      if (f.maxLength && String(value || '').length > f.maxLength)
        errors[f.key] = 'Máximo ' + f.maxLength + ' caracteres.';
    }
    const old = (s[entity] as RecordData[]).find((r) => r.id === d.id);
    if (d.id && !old) throw new Error('Registro no encontrado.');
    if (entity === 'categories') {
      if (
        s.categories.some(
          (c) => c.id !== d.id && c['name'].toLowerCase() === d['name']?.toLowerCase(),
        )
      )
        errors['name'] = 'La categoría ya existe.';
      const count = s.products.filter((p) => p['active'] && p['categoryId'] === d.id).length;
      if (d['active'] === false && count)
        errors['active'] =
          'No se puede desactivar: tiene ' + count + ' productos activos. Reasígnalos primero.';
    }
    if (entity === 'products') {
      if (
        s.products.some(
          (p) => p.id !== d.id && p['code'].toLowerCase() === d['code']?.toLowerCase(),
        )
      )
        errors['code'] = 'El código ya existe.';
      if (
        !s.categories.some(
          (c) =>
            c.id === Number(d['categoryId']) &&
            (c['active'] || (old && !old['active'] && old['categoryId'] === c.id)),
        )
      )
        errors['categoryId'] = 'Selecciona una categoría activa.';
      if (
        !s.suppliers.some(
          (v) => v.id === Number(d['supplierId']) && (v['active'] || old?.['supplierId'] === v.id),
        )
      )
        errors['supplierId'] = 'Selecciona un proveedor activo.';
      for (const k of ['minimum', ...(!d.id ? ['initialStock'] : [])]) {
        if (
          d[k] !== undefined &&
          d[k] !== '' &&
          (!Number.isFinite(Number(d[k])) || Number(d[k]) < 0)
        )
          errors[k] = 'Introduce un número sin negativos.';
      }
    }
    if (entity === 'suppliers') {
      if (!/^\d{11}$/.test(d['ruc'] || '')) errors['ruc'] = 'El RUC debe tener 11 dígitos.';
      else if (s.suppliers.some((v) => v.id !== d.id && v['ruc'] === d['ruc']))
        errors['ruc'] = 'El RUC ya existe.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d['email'] || ''))
        errors['email'] = 'Introduce un correo válido.';
      if (!/^\d{9}$/.test(d['phone'] || '')) errors['phone'] = 'El teléfono debe tener 9 dígitos.';
    }
    if (entity === 'users') {
      if (/\s/.test(d['username'] || ''))
        errors['username'] = 'El usuario no puede contener espacios.';
      if (
        s.users.some(
          (u) => u.id !== d.id && u.username.toLowerCase() === d['username']?.toLowerCase(),
        )
      )
        errors['username'] = 'Ese usuario ya existe.';
      if (!['ADMINISTRADOR', 'ENCARGADO'].includes(d['role']))
        errors['role'] = 'Selecciona un rol válido.';
      if (!d.id || d['password'] || d['passwordConfirm']) {
        if (!d['password'] || d['password'].length < 8)
          errors['password'] = 'Se requieren al menos 8 caracteres.';
        if (!d['passwordConfirm'] || d['passwordConfirm'] !== d['password'])
          errors['passwordConfirm'] = 'Las contraseñas no coinciden.';
      }
      if (old?.['active'] && d['active'] === false && old.id === this.auth.user()?.id)
        errors['active'] = 'No puedes desactivar tu propia cuenta.';
      if (
        old?.['active'] &&
        old['role'] === 'ADMINISTRADOR' &&
        (d['active'] === false || d['role'] !== 'ADMINISTRADOR') &&
        s.users.filter((u) => u.active && u.role === 'ADMINISTRADOR').length <= 1
      )
        errors[d['active'] === false ? 'active' : 'role'] =
          'Debe quedar al menos un administrador activo.';
    }
    if (['categories', 'suppliers', 'users'].includes(entity) && typeof d['active'] !== 'boolean')
      errors['active'] = 'Selecciona un estado.';
    if (Object.keys(errors).length) throw new ValidationError(errors);
  }
  async save(entity: Entity, data: RecordData): Promise<RecordData> {
    await this.store.ready;
    const actor = this.auth.user();
    if (!actor) throw new Error('Inicia sesión.');
    if (entity === 'audit') throw new Error('La auditoría es de solo lectura.');
    if (entity !== 'movements' && !this.auth.admin())
      throw new Error('Acción exclusiva del administrador.');
    const d = { ...data };
    for (const k of Object.keys(d))
      if (typeof d[k] === 'string' && !['password', 'passwordConfirm'].includes(k))
        d[k] = d[k].trim();
    if (!d.id && ['categories', 'suppliers', 'users'].includes(entity) && d['active'] === undefined)
      d['active'] = true;
    if (entity === 'movements') return this.movement(d, actor.id);
    this.validate(entity, d);
    const passwordHash =
      entity === 'users' && d['password'] ? await hashPassword(d['password']) : undefined;
    if (this.auth.user()?.id !== actor.id || !this.auth.admin())
      throw new Error('La sesión ha cambiado.');
    this.validate(entity, d); // Revalidar tras el cálculo asíncrono del hash.
    delete d['password'];
    delete d['passwordConfirm'];
    delete d['passwordHash'];
    let saved!: RecordData;
    this.store.update((next) => {
      const list = next[entity] as RecordData[];
      if (d.id) {
        const target = list.find((x) => x.id === d.id)!;
        for (const f of this.fields(entity, d))
          if (!['password', 'passwordConfirm', 'initialStock'].includes(f.key))
            target[f.key] = d[f.key];
        if (passwordHash) target['passwordHash'] = passwordHash;
        saved = target;
      } else {
        saved = { id: this.id(list), active: true, date: new Date().toISOString() };
        for (const f of this.fields(entity))
          if (!['password', 'passwordConfirm', 'initialStock'].includes(f.key))
            saved[f.key] = d[f.key];
        if (passwordHash) saved['passwordHash'] = passwordHash;
        if (entity === 'products') saved['stock'] = Number(d['initialStock'] || 0);
        list.unshift(saved);
        if (entity === 'products' && saved['stock'] > 0) {
          next.movements.unshift({
            id: this.id(next.movements),
            productId: saved.id,
            userId: actor.id,
            type: 'Entrada',
            quantity: saved['stock'],
            before: 0,
            after: saved['stock'],
            reason: 'Stock inicial',
            date: new Date().toISOString(),
          });
        }
      }
      if (entity === 'products') {
        saved['categoryId'] = Number(saved['categoryId']);
        saved['supplierId'] = Number(saved['supplierId']);
        saved['minimum'] = Number(saved['minimum']);
      }
      this.audit(next, d.id ? 'EDITAR' : 'CREAR', entity + ': ' + saved['name'], actor.id);
    });
    return { id: saved.id };
  }
  private movement(d: RecordData, userId: number): RecordData {
    if (d.id) throw new Error('Los movimientos no se editan.');
    const errors: Record<string, string> = {};
    const p = this.store
      .state()
      .products.find((p) => p.id === Number(d['productId']) && p['active']);
    const q = Number(d['quantity']);
    if (!p) errors['productId'] = 'Selecciona un producto activo.';
    if (!['Entrada', 'Salida', 'Ajuste'].includes(d['type']))
      errors['type'] = 'Selecciona una operación.';
    if (
      d['quantity'] === '' ||
      d['quantity'] == null ||
      !Number.isFinite(q) ||
      q < 0 ||
      (d['type'] !== 'Ajuste' && q === 0)
    )
      errors['quantity'] = 'Introduce una cantidad válida.';
    if (d['type'] === 'Ajuste' && !this.auth.admin())
      errors['type'] = 'El ajuste requiere administrador.';
    if (d['type'] === 'Ajuste' && !d['reason']) errors['reason'] = 'El ajuste requiere motivo.';
    if (p && d['type'] === 'Salida' && q > p['stock']) errors['quantity'] = 'Stock insuficiente.';
    if (Object.keys(errors).length) throw new ValidationError(errors);
    let saved!: RecordData;
    this.store.update((s) => {
      const product = s.products.find((x) => x.id === p!.id)!;
      const before = product['stock'];
      const after = d['type'] === 'Entrada' ? before + q : d['type'] === 'Salida' ? before - q : q;
      product['stock'] = after;
      saved = {
        id: this.id(s.movements),
        productId: product.id,
        userId,
        type: d['type'],
        quantity: after - before,
        before,
        after,
        reason: d['reason'],
        date: new Date().toISOString(),
      };
      s.movements.unshift(saved);
      this.audit(
        s,
        'REGISTRAR ' + d['type'].toUpperCase(),
        product['name'] + ': ' + before + ' → ' + after,
        userId,
      );
    });
    return { id: saved.id };
  }
  toggle(entity: Entity, row: RecordData): void {
    if (!this.auth.admin()) throw new Error('Acción exclusiva del administrador.');
    if (!['products', 'categories', 'suppliers', 'users'].includes(entity))
      throw new Error('Operación no disponible.');
    const current = (this.store.state()[entity] as RecordData[]).find((r) => r.id === row.id);
    if (!current) throw new Error('Registro no encontrado.');
    const next = { ...current, active: !current['active'] };
    if (entity === 'categories' && !next.active) {
      const count = this.store
        .state()
        .products.filter((p) => p['active'] && p['categoryId'] === row.id).length;
      if (count)
        throw new Error(
          'No se puede desactivar: tiene ' + count + ' productos activos. Reasígnalos primero.',
        );
    }
    if (
      entity === 'products' &&
      next.active &&
      !this.store.state().categories.some((c) => c.id === current['categoryId'] && c['active'])
    )
      throw new Error('Primero activa la categoría.');
    if (entity === 'users') this.validate('users', next);
    this.store.update((s) => {
      const target = (s[entity] as RecordData[]).find((r) => r.id === row.id)!;
      target['active'] = next.active;
      this.audit(
        s,
        next.active ? 'ACTIVAR' : 'DESACTIVAR',
        entity + ': ' + target['name'],
        this.auth.user()!.id,
      );
    });
  }
}
