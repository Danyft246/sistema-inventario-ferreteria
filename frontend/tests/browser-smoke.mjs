import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = process.env.INVENTORY_TEST_URL ?? 'http://localhost:4201';
const password = process.env.INVENTORY_TEST_ADMIN_PASSWORD;
if (!password) throw new Error('Ejecuta esta prueba con backend/tests/run_browser.py.');
const browser = await chromium.launch({ channel: 'msedge' });
const adminContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const employeeContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
const admin = await adminContext.newPage();
const employee = await employeeContext.newPage();
const failures = [];
for (const page of [admin, employee]) page.on('pageerror', error => failures.push(error.message));

async function login(page, username, secret) {
  await page.goto(url);
  await page.getByLabel('Usuario', { exact: true }).fill(username);
  await page.getByLabel('Contraseña', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByRole('heading', { name: 'Productos' }).waitFor();
}
async function nav(page, name) {
  const menu = page.getByRole('button', { name: 'Mostrar menú' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
  await page.getByRole('heading', { name, exact: true }).waitFor();
}
async function choose(dialog, label, search, option) {
  await dialog.getByRole('combobox', { name: new RegExp(label, 'i') }).fill(search);
  await dialog.getByRole('option', { name: new RegExp(option, 'i') }).click();
}

try {
  await login(admin, 'admin', password);
  await nav(admin, 'Categorías');
  await admin.getByRole('button', { name: 'Nueva categoría' }).click();
  let dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Nombre', { exact: false }).fill('Cableado');
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  await admin.getByRole('button', { name: 'Cableado', exact: true }).waitFor();

  await nav(admin, 'Productos');
  await admin.getByRole('button', { name: 'Registrar producto' }).click();
  dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Nombre del producto').fill('Cable eléctrico');
  await choose(dialog, 'Categoría', 'cabl', 'Cableado');
  await dialog.getByLabel('Unidad de medida').selectOption({ label: 'Metro' });
  await dialog.getByLabel('Stock mínimo').fill('2');
  await dialog.getByLabel('Stock inicial').fill('5');
  await dialog.getByLabel('Precio de venta').fill('4.5');
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  await admin.getByRole('button', { name: 'Cable eléctrico' }).waitFor();
  if (process.env.INVENTORY_TEST_SCREENSHOT) await admin.screenshot({ path: process.env.INVENTORY_TEST_SCREENSHOT });

  await nav(admin, 'Proveedores');
  await admin.getByRole('button', { name: 'Registrar proveedor' }).click();
  dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Nombre o razón social').fill('Proveedor de cableado');
  await dialog.getByLabel('RUC').fill('12345678901');
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  await admin.getByRole('button', { name: 'Proveedor de cableado' }).waitFor();

  await nav(admin, 'Cuentas');
  await admin.getByRole('button', { name: 'Crear cuenta' }).click();
  dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Nombres').fill('Luis');
  await dialog.getByLabel('Apellidos').fill('Vega');
  await dialog.getByLabel('Nombre de usuario').fill('luis');
  await dialog.getByLabel(/^Contraseña/).fill(password);
  await dialog.getByLabel('Confirmar contraseña').fill(password);
  await dialog.getByRole('button', { name: 'Crear cuenta' }).click();
  await admin.getByText('Luis Vega', { exact: true }).waitFor();

  await login(employee, 'luis', password);
  assert.equal(await employee.getByRole('button', { name: 'Registrar producto' }).count(), 0);
  await nav(employee, 'Mi perfil');
  await employee.getByText('luis', { exact: true }).waitFor();
  assert.equal(await employee.getByRole('button', { name: 'Cambiar contraseña' }).count(), 0);
  await nav(employee, 'Movimientos');
  await employee.getByText('No se encontraron movimientos.').waitFor();
  await employee.getByRole('button', { name: 'Registrar movimiento' }).click();
  dialog = employee.getByRole('dialog');
  await choose(dialog, 'Categoría', 'cabl', 'Cableado');
  await choose(dialog, 'Producto', 'eléct', 'Cable eléctrico');
  await choose(dialog, 'Proveedor', '12345', 'Proveedor de cableado');
  await dialog.getByLabel('Cantidad').fill('0.5');
  await dialog.getByRole('button', { name: 'Guardar movimiento' }).click();
  await employee.getByText('Movimiento registrado.', { exact: true }).waitFor();
  await employee.getByRole('button', { name: 'Ver detalle' }).click();
  await employee.getByRole('dialog').getByText('Proveedor de cableado', { exact: true }).waitFor();
  await employee.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).first().click();
  assert.equal(await employee.getByText('Stock inicial', { exact: true }).count(), 0);

  await admin.getByRole('button', { name: 'Desactivar', exact: true }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Desactivar', exact: true }).click();
  await admin.getByText('Registro desactivado.', { exact: true }).waitFor();
  await employee.bringToFront();
  try {
    await employee.getByRole('heading', { name: 'Tu cuenta ha sido desactivada' }).waitFor({ timeout: 15000 });
  } catch (error) {
    console.error('Vista del empleado:', employee.url(), (await employee.locator('body').innerText()).slice(0, 1000), failures);
    throw error;
  }
  await employee.getByRole('button', { name: 'Volver al inicio de sesión' }).click();
  await employee.getByRole('button', { name: 'Iniciar sesión' }).waitFor();

  await nav(admin, 'Auditoría');
  await admin.getByText('Desactivación', { exact: true }).last().waitFor();
  await nav(admin, 'Mi perfil');
  await admin.getByRole('button', { name: 'Editar mis datos' }).click();
  dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Nombres').fill('Ana María');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await admin.getByText('Tus datos se actualizaron.').waitFor();
  assert.deepEqual(failures, []);
  console.log('Navegador: alta de catálogo y empleado, registro de entrada móvil, historial propio, auditoría y revocación comprobados.');
} finally {
  await browser.close();
}
