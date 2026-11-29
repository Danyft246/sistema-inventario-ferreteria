import { Injectable, signal } from '@angular/core';
import { State } from '../models/inventory.model';
const KEY = 'ferrocontrol_local_v2';
export function initialState(): State {
  const date = new Date().toISOString();
  return {
    session: null,
    users: [
      {
        id: 1,
        name: 'Administrador principal',
        username: 'administrador',
        password: '12345678',
        role: 'ADMINISTRADOR',
        active: true,
        date,
      },
    ],
    categories: [
      {
        id: 1,
        name: 'Herramientas manuales',
        description: 'Herramientas para trabajos generales',
        active: true,
        date,
      },
      { id: 2, name: 'Electricidad', description: 'Materiales eléctricos', active: true, date },
      { id: 3, name: 'Plomería', description: 'Conexiones y tuberías', active: true, date },
    ],
    products: [
      {
        id: 1,
        code: 'HER-001',
        name: 'Martillo de uña',
        description: 'Acero, 16 oz',
        categoryId: 1,
        unit: 'unidad',
        stock: 14,
        minimum: 5,
        active: true,
        date,
      },
      {
        id: 2,
        code: 'ELE-001',
        name: 'Cable THW 12 AWG',
        description: 'Cable por metro',
        categoryId: 2,
        unit: 'metro',
        stock: 4,
        minimum: 10,
        active: true,
        date,
      },
      {
        id: 3,
        code: 'PLO-001',
        name: 'Codo PVC 1/2"',
        description: 'Conexión para agua',
        categoryId: 3,
        unit: 'unidad',
        stock: 0,
        minimum: 8,
        active: true,
        date,
      },
    ],
    suppliers: [
      {
        id: 1,
        name: 'Distribuidora Central',
        email: 'ventas@ejemplo.com',
        phone: '987 654 321',
        active: true,
        date,
      },
    ],
    movements: [],
    audit: [{ id: 1, date, userId: 1, action: 'INICIALIZAR', detail: 'Datos de demostración' }],
  };
}
@Injectable({ providedIn: 'root' })
export class StorageService {
  readonly state = signal<State>(this.load());
  private load(): State {
    try {
      const value = localStorage.getItem(KEY);
      return value ? JSON.parse(value) : initialState();
    } catch {
      return initialState();
    }
  }
  update(change: (state: State) => void): void {
    const next = structuredClone(this.state());
    change(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      throw new Error('No se pudo guardar. Comprueba el espacio o los permisos del navegador.');
    }
    this.state.set(next);
  }
  reset(): void {
    const next = initialState();
    localStorage.setItem(KEY, JSON.stringify(next));
    this.state.set(next);
  }
}
