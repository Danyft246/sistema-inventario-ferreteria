import assert from 'node:assert/strict';
import test from 'node:test';
import { dateEnd, dateStart, previewStock, price } from './format.ts';

test('calcula el saldo decimal y conserva los saldos negativos para validarlos', () => {
  assert.equal(previewStock('0.3', 0.1, false), 0.4);
  assert.equal(previewStock('5', 6, true), -1);
  assert.equal(previewStock('5', 0, true), null);
});

test('incluye todo el día seleccionado en el historial de Lima', () => {
  assert.equal(dateStart('2026-12-07'), '2026-12-07T00:00:00-05:00');
  assert.equal(dateEnd('2026-12-07'), '2026-12-08T05:00:00.000Z');
});

test('distingue un precio pendiente de un precio establecido en cero', () => {
  assert.equal(price(null), 'Precio pendiente');
  assert.match(price(0), /0[.,]00/);
});
