export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(value),
  );
}
export function stockStatus(p: { [key: string]: any }): string {
  return !p['active']
    ? 'Inactivo'
    : p['stock'] === 0
      ? 'Agotado'
      : p['stock'] <= p['minimum']
        ? 'Stock bajo'
        : 'Disponible';
}
