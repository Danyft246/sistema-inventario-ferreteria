import { Account, Category, Product, Supplier } from '../../core/models/dtos/inventory';

export type CatalogKind = 'productos' | 'categorias' | 'proveedores' | 'cuentas';
export interface CatalogRow extends Partial<Product>, Partial<Category>, Partial<Supplier>, Partial<Account> {
  id: number;
  created_at: string;
  active: boolean;
  version: number;
}
export const catalogData = {
  productos: { title: 'Productos', label: 'producto', path: '/productos', create: 'Registrar producto', search: 'Buscar por nombre', intro: 'Consulta existencias, precios y datos del catálogo.' },
  categorias: { title: 'Categorías', label: 'categoría', path: '/categorias', create: 'Nueva categoría', search: 'Buscar por nombre', intro: 'Consulta las familias del catálogo y sus productos asociados.' },
  proveedores: { title: 'Proveedores', label: 'proveedor', path: '/proveedores', create: 'Registrar proveedor', search: 'Buscar por nombre o RUC', intro: 'Consulta y administra los datos de tus proveedores.' },
  cuentas: { title: 'Cuentas', label: 'cuenta', path: '/empleados', create: 'Crear cuenta', search: 'Buscar por nombre de usuario', intro: 'Administra el acceso de los empleados al sistema.' },
};

