export type Role = 'admin' | 'employee';
export type Amount = number | string;
export type Kind = 'entrada' | 'salida' | 'ajuste';
export type Direction = 'sumar' | 'restar';

export interface RecordDto {
  id: number;
  created_at: string;
}

export interface EditableDto extends RecordDto {
  active: boolean;
  version: number;
}

export interface Account extends EditableDto {
  username: string;
  first_name: string;
  last_name: string;
  role: Role;
}

export interface Category extends EditableDto {
  name: string;
  description: string | null;
  product_count: number;
  active_product_count: number;
}

export interface Unit extends RecordDto {
  name: string;
  decimal_allowed: boolean;
}

export interface Supplier extends EditableDto {
  name: string;
  ruc: string;
  address?: string | null;
  contact?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface Product extends EditableDto {
  name: string;
  description: string | null;
  category_id: number;
  category: string;
  unit_id: number;
  unit: Unit;
  stock: Amount;
  stock_minimum: Amount;
  price: Amount | null;
  stock_status: 'sin_stock' | 'bajo' | 'disponible';
}

export interface Movement extends RecordDto {
  product_id: number;
  product_name: string;
  unit_name: string;
  actor: string;
  actor_id: number;
  kind: Kind;
  direction: Direction;
  quantity: Amount;
  stock_before: Amount;
  stock_after: Amount;
  reason: string | null;
  note: string | null;
  opening: boolean;
  supplier: string | null;
}

export interface Audit extends RecordDto {
  area: string;
  action: string;
  actor: string;
  actor_id: number;
  record_id: number;
  record_label: string;
  changes: Record<string, { before: unknown; after: unknown }>;
}

export interface Page<T> { items: T[]; total: number; page: number; size: number; quantity_total?: Amount; }
export interface SessionResponse { token: string; account: Account; }
export interface Reason { name: string; group: string; loss: boolean; directions: Direction[]; }
export interface Option { value: string; label: string; subtitle?: string; }

