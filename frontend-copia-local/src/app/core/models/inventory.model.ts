export type Role = 'ADMINISTRADOR' | 'ENCARGADO';
export type Entity = 'products' | 'categories' | 'suppliers' | 'users' | 'movements' | 'audit';
export interface RecordData {
  id: number;
  [key: string]: any;
}
export interface User extends RecordData {
  name: string;
  username: string;
  passwordHash: string;
  role: Role;
  active: boolean;
}
export interface State {
  products: RecordData[];
  categories: RecordData[];
  suppliers: RecordData[];
  users: User[];
  movements: RecordData[];
  audit: RecordData[];
  session: number | null;
}
export interface Field {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'email' | 'password' | 'select';
  options?: { value: any; label: string }[];
  required?: boolean;
  min?: number;
  maxLength?: number;
}
export interface Column {
  key: string;
  label: string;
}
export interface PageConfig {
  entity: Entity;
  title: string;
  description: string;
  singular: string;
  columns: Column[];
}
