import type { Amount } from '../core/models/dtos/inventory';

const quantity = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 });
const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const date = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' });

export function amount(value: Amount) { return quantity.format(Number(value)); }
export function price(value: Amount | null) { return value === null ? 'Precio pendiente' : money.format(Number(value)); }
export function dateTime(value: string) { return date.format(new Date(value)); }
export function dateStart(value: string) { return value ? value + 'T00:00:00-05:00' : ''; }
export function dateEnd(value: string) { return value ? new Date(Date.parse(dateStart(value)) + 86400000).toISOString() : ''; }
export function previewStock(stock: Amount, quantity: unknown, subtract: boolean): number | null {
  const value = Number(quantity);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round((Number(stock) + value * (subtract ? -1 : 1)) * 1000) / 1000;
}

