import { Injectable, signal } from '@angular/core';
import { State } from '../models/inventory.model';
import { hashPassword } from '../security/password';
const KEY = 'ferrocontrol_copia_cambios_v1';
export function initialState(): State {
  const date = new Date().toISOString();
  return {
    session: null,
    users: [
      {
        id: 1,
        name: 'Administrador principal',
        username: 'administrador',
        passwordHash:
          'pbkdf2$210000$768b3482e4c3ae137ead69bf811e6c14$7fd81ab71d75c74bf0222060d4fd6d09c7a8bccae3aec3188f5ca195a89839fe',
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
        supplierId: 1,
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
        supplierId: 1,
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
        supplierId: 1,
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
        ruc: '20123456789',
        email: 'ventas@ejemplo.com',
        phone: '987654321',
        active: true,
        date,
      },
    ],
    movements: [
      {
        id: 2,
        productId: 2,
        userId: 1,
        type: 'Entrada',
        quantity: 4,
        before: 0,
        after: 4,
        reason: 'Stock inicial',
        date,
      },
      {
        id: 1,
        productId: 1,
        userId: 1,
        type: 'Entrada',
        quantity: 14,
        before: 0,
        after: 14,
        reason: 'Stock inicial',
        date,
      },
    ],
    audit: [{ id: 1, date, userId: 1, action: 'INICIALIZAR', detail: 'Datos de demostración' }],
  };
}
@Injectable({ providedIn: 'root' })
export class StorageService {
  readonly state = signal<State>(this.load());
  readonly ready = this.migratePasswords();
  private async migratePasswords(): Promise<void> {
    const legacy = this.state().users.some((u) => typeof u['password'] === 'string');
    if (!legacy) return;
    const hashes = await Promise.all(
      this.state().users.map(async (u) => ({
        id: u.id,
        hash:
          typeof u['password'] === 'string' ? await hashPassword(u['password']) : u.passwordHash,
      })),
    );
    this.update((s) => {
      for (const user of s.users) {
        user.passwordHash = hashes.find((h) => h.id === user.id)!.hash;
        delete user['password'];
        delete user['passwordConfirm'];
      }
    });
  }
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
