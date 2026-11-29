export class ValidationError extends Error {
  constructor(readonly fields: Record<string, string>) {
    super(Object.values(fields)[0] || 'Revisa los datos del formulario.');
  }
}
