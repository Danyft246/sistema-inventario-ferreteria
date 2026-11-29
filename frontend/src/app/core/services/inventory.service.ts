import { Injectable, inject } from '@angular/core';
import { Entity, Field, RecordData, State } from '../models/inventory.model';
import { AuthService } from './auth.service';
import { StorageService } from './storage.service';
import { stockStatus, formatDate } from '../../shared/utils/format';
@Injectable({ providedIn: 'root' })
export class InventoryService {
  readonly store = inject(StorageService);
  readonly auth = inject(AuthService);
  private id(items: RecordData[]): number {
    return Math.max(0, ...items.map((x) => x.id)) + 1;
  }
  private audit(s: State, action: string, detail: string): void {
    s.audit.unshift({
      id: this.id(s.audit),
      date: new Date().toISOString(),
      userId: this.auth.user()!.id,
      action,
      detail,
    });
  }
  rows(entity: Entity): RecordData[] {
    const s = this.store.state();
    if (entity === 'products')
      return s.products
        .filter((p) => this.auth.admin() || p['active'])
        .map((p) => ({
          ...p,
          category: s.categories.find((c) => c.id === p['categoryId'])?.['name'],
          status: stockStatus(p),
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
    if (entity === 'audit')
      return this.auth.admin()
        ? s.audit.map((a) => ({
            ...a,
            user: s.users.find((u) => u.id === a['userId'])?.name,
            date: formatDate(a['date']),
          }))
        : [];
    if (!this.auth.admin()) return [];
    return s[entity].map((r) => ({
      ...r,
      status: r['active'] ? 'Activo' : 'Inactivo',
      roleLabel: r['role'] === 'ADMINISTRADOR' ? 'Administrador' : 'Encargado',
      date: formatDate(r['date']),
    }));
  }
  fields(entity: Entity): Field[] {
    const name: Field = { key: 'name', label: 'Nombre', required: true };
    if (entity === 'categories') return [name, { key: 'description', label: 'Descripción' }];
    if (entity === 'suppliers')
      return [
        name,
        { key: 'email', label: 'Correo', type: 'email' },
        { key: 'phone', label: 'Teléfono' },
      ];
    if (entity === 'products')
      return [
        { key: 'code', label: 'Código', required: true },
        name,
        { key: 'description', label: 'Descripción' },
        {
          key: 'categoryId',
          label: 'Categoría',
          type: 'select',
          required: true,
          options: this.store
            .state()
            .categories.filter((c) => c['active'])
            .map((c) => ({ value: c.id, label: c['name'] })),
        },
        { key: 'unit', label: 'Unidad de medida', required: true },
        { key: 'minimum', label: 'Stock mínimo', type: 'number', min: 0, required: true },
      ];
    if (entity === 'users')
      return [
        name,
        { key: 'username', label: 'Usuario', required: true },
        {
          key: 'password',
          label: 'Contraseña (mínimo 8 caracteres)',
          type: 'password',
          required: true,
        },
      ];
    if (entity === 'movements')
      return [
        {
          key: 'productId',
          label: 'Producto',
          required: true,
          type: 'select',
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
  save(entity: Entity, data: RecordData): void {
    if (!this.auth.user()) throw new Error('Inicia sesión.');
    if (entity !== 'movements' && !this.auth.admin())
      throw new Error('Acción exclusiva del administrador.');
    const d = { ...data };
    for (const k of Object.keys(d)) if (typeof d[k] === 'string') d[k] = d[k].trim();
    if (['products', 'categories', 'suppliers', 'users'].includes(entity) && !d['name'])
      throw new Error('El nombre es obligatorio.');
    const s = this.store.state();
    if (
      entity === 'categories' &&
      s.categories.some((c) => c.id !== d.id && c['name'].toLowerCase() === d['name'].toLowerCase())
    )
      throw new Error('La categoría ya existe.');
    if (entity === 'products') {
      if (
        !d['code'] ||
        !d['unit'] ||
        !s.categories.some((c) => c.id === Number(d['categoryId']) && c['active'])
      )
        throw new Error('Completa código, unidad y una categoría activa.');
      if (
        s.products.some((p) => p.id !== d.id && p['code'].toLowerCase() === d['code'].toLowerCase())
      )
        throw new Error('El código ya existe.');
      d['categoryId'] = Number(d['categoryId']);
      d['minimum'] = Number(d['minimum']);
      if (!Number.isFinite(d['minimum']) || d['minimum'] < 0)
        throw new Error('Stock mínimo inválido.');
    }
    if (entity === 'users') {
      if (!d['username'] || d['password']?.length < 8)
        throw new Error('Completa el usuario y una contraseña de 8 caracteres.');
      if (s.users.some((u) => u.username.toLowerCase() === d['username'].toLowerCase()))
        throw new Error('Ese usuario ya existe.');
    }
    this.store.update((next) => {
      if (entity === 'movements') {
        const p = next.products.find((p) => p.id === Number(d['productId']));
        const q = Number(d['quantity']);
        const type = d['type'];
        if (
          !p ||
          !p['active'] ||
          !['Entrada', 'Salida', 'Ajuste'].includes(type) ||
          !Number.isFinite(q) ||
          q < 0 ||
          (type !== 'Ajuste' && q === 0)
        )
          throw new Error('Producto, operación o cantidad inválidos.');
        if (type === 'Ajuste' && (!this.auth.admin() || !d['reason']))
          throw new Error('El ajuste requiere administrador y motivo.');
        const before = p['stock'];
        const after = type === 'Entrada' ? before + q : type === 'Salida' ? before - q : q;
        if (after < 0) throw new Error('Stock insuficiente.');
        p['stock'] = after;
        next.movements.unshift({
          id: this.id(next.movements),
          productId: p.id,
          userId: this.auth.user()!.id,
          type,
          quantity: after - before,
          before,
          after,
          reason: d['reason'],
          date: new Date().toISOString(),
        });
        this.audit(
          next,
          'REGISTRAR ' + type.toUpperCase(),
          p['name'] + ': ' + before + ' → ' + after,
        );
        return;
      }
      const list = next[entity] as RecordData[];
      if (d.id) {
        const target = list.find((x) => x.id === d.id);
        if (!target) throw new Error('Registro no encontrado.');
        for (const f of this.fields(entity)) target[f.key] = d[f.key];
      } else
        list.unshift({
          ...d,
          id: this.id(list),
          active: true,
          date: new Date().toISOString(),
          ...(entity === 'products' ? { stock: 0 } : {}),
          ...(entity === 'users' ? { role: 'ENCARGADO' } : {}),
        } as any);
      this.audit(next, d.id ? 'EDITAR' : 'CREAR', entity + ': ' + d['name']);
    });
  }
  toggle(entity: Entity, row: RecordData): void {
    if (!this.auth.admin()) throw new Error('Acción exclusiva del administrador.');
    if (entity === 'users' && row['role'] === 'ADMINISTRADOR')
      throw new Error('La cuenta administrativa está protegida.');
    if (
      entity === 'categories' &&
      row['active'] &&
      this.store.state().products.some((p) => p['categoryId'] === row.id && p['active'])
    )
      throw new Error('Primero desactiva o reasigna los productos activos de esta categoría.');
    if (
      entity === 'products' &&
      !row['active'] &&
      !this.store.state().categories.some((c) => c.id === row['categoryId'] && c['active'])
    )
      throw new Error('Primero activa la categoría.');
    this.store.update((s) => {
      const r = (s[entity] as RecordData[]).find((x) => x.id === row.id)!;
      r['active'] = !r['active'];
      this.audit(s, r['active'] ? 'ACTIVAR' : 'DESACTIVAR', entity + ': ' + r['name']);
    });
  }
  resetPassword(id: number, password: string): void {
    if (!this.auth.admin()) throw new Error('Solo el administrador cambia contraseñas.');
    if (password.length < 8) throw new Error('Se requieren 8 caracteres.');
    this.store.update((s) => {
      const u = s.users.find((u) => u.id === id)!;
      u.password = password;
      this.audit(s, 'CAMBIAR CONTRASEÑA', u.username);
    });
  }
}
