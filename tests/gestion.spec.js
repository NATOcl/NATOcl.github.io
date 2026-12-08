import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('un visitante no puede abrir el carrito ni los paneles por URL', async ({ page }) => {
    for (const ruta of ['/carrito', '/vendedor', '/admin', '/mi-perfil']) {
        await page.goto(ruta);
        await expect(page).toHaveURL(/\/login$/);
    }
});

for (const status of [400, 403]) {
    test(`Mis órdenes muestra el campo error del PATCH ${status}`, async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem('petcare_session', JSON.stringify({ token: 'prueba', role: 'cliente' })));
        await page.route('**/api/v1/ordenes', r => r.fulfill({ json: [{ id: 1, estado: 'PENDIENTE', total: 100 }] }));
        await page.route('**/api/v1/ordenes/1/pagar', r => r.fulfill({ status, json: { error: 'No se puede pagar esta orden' } }));
        await page.goto('/mis-ordenes');
        await page.getByRole('button', { name: 'Pagar' }).click();
        await expect(page.getByRole('alert')).toHaveText('No se puede pagar esta orden');
    });
}

test('cliente edita su ficha, sin controles administrativos ni acceso a fichas ajenas', async ({ page }) => {
    const email = 'cliente@example.com';
    const ficha = { id: 5, nombre: 'Camila', apellido: 'Soto', rut: '12345678', telefono: '987654321', email };
    await page.addInitScript(({ email }) => localStorage.setItem('petcare_session', JSON.stringify({ token: 'a', role: 'cliente', email })), { email });
    await page.route('**/api/v1/clientes', r => r.fulfill({ json: [ficha] }));
    await page.route('**/api/v1/clientes/5', r => r.fulfill({ json: { id: 5, ...r.request().postDataJSON() } }));
    await page.goto('/mi-perfil');
    await expect(page.getByRole('link', { name: 'Admin', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Eliminar' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Nombre', { exact: true }).fill('Francisca');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('cell', { name: 'Francisca' })).toBeVisible();
    await page.goto('/users/6');
    await expect(page.getByText('No hay registros disponibles.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0);
});

test('un 401 irrecuperable conserva el error del servidor al volver al login', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('petcare_session', JSON.stringify({ token: 'a', refreshToken: 'r', role: 'cliente' })));
    await page.route('**/api/v1/ordenes', r => r.fulfill({ status: 401, json: { error: 'Acceso caducado' } }));
    await page.route('**/api/v1/auth/refresh', r => r.fulfill({ status: 401, json: { error: 'Renovación rechazada' } }));
    await page.goto('/mis-ordenes');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('alert')).toHaveText('Renovación rechazada');
});

test('el administrador registra un vendedor y este crea, edita y liquida órdenes reales', async ({ page, request }) => {
    test.skip(process.env.PETCARE_BACKEND_LOCAL !== '1', 'Requiere Spring Boot con H2 de pruebas.');
    const base = 'http://127.0.0.1:8080/api/v1';
    await page.route('**/api/v1/**', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
    async function login(email, password) {
        await page.goto('/login');
        await page.locator('#email').fill(email);
        await page.locator('#password').fill(password);
        await page.getByRole('button', { name: 'Ingresar' }).click();
    }
    const id = randomUUID();
    const email = `v-${id}@example.com`;
    await login('admin@duoc.cl', 'admin123');
    await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole('button', { name: 'Usuarios', exact: true }).click();
    await page.getByRole('button', { name: /Nuevo Usuario/ }).click();
    const form = page.locator('form').filter({ has: page.locator('input[type=password]') });
    await form.locator('input[type=text]').fill('Vendedor prueba');
    await form.locator('input[type=email]').fill(email);
    await form.locator('input[type=password]').fill(id);
    await form.locator('select').selectOption('Vendedor');
    const alta = page.waitForResponse(`${base}/auth/register-role?rol=VENDEDOR`);
    await form.getByRole('button', { name: 'Guardar' }).click();
    expect((await alta).status()).toBe(201);
    await login(email, id);
    await expect(page).toHaveURL(/\/vendedor$/);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/vendedor');
    await page.getByRole('button', { name: 'Servicios', exact: true }).click();
    await expect(page.getByRole('cell', { name: 'Consulta General' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nuevo registro' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Clientes', exact: true }).click();
    await page.getByRole('button', { name: 'Nuevo registro' }).click();
    for (const [campo, valor] of Object.entries({ Nombre: 'Prueba', Apellido: 'QA', RUT: id.slice(0, 10), Correo: email, Teléfono: '987654321' })) {
        await page.getByLabel(campo, { exact: true }).fill(valor);
    }
    const crearCliente = page.waitForResponse(r => r.url() === `${base}/clientes` && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Guardar' }).click();
    const cliente = await (await crearCliente).json();
    expect(cliente.id).toBeTruthy();
    await expect(page.getByRole('button', { name: 'Eliminar' })).toHaveCount(0);
    const [servicio] = await (await request.get(`${base}/servicios`)).json();
    await page.getByRole('button', { name: 'Órdenes', exact: true }).click();
    for (const [accion, estado] of [['Pagar', 'PAGADA'], ['Cancelar', 'CANCELADA']]) {
        await page.getByRole('button', { name: 'Nuevo registro' }).click();
        await page.getByLabel('ID de cliente').fill(String(cliente.id));
        await page.getByLabel('ID de servicio').fill(String(servicio.id));
        const crear = page.waitForResponse(r => r.url() === `${base}/ordenes` && r.request().method() === 'POST');
        await page.getByRole('button', { name: 'Guardar' }).click();
        const orden = await (await crear).json();
        const fila = page.getByRole('row').filter({ has: page.getByRole('cell', { name: String(orden.id), exact: true }) }).filter({ hasText: 'Prueba' }).last();
        await fila.getByRole('button', { name: 'Editar' }).click();
        await page.getByLabel('Cantidad').fill('2');
        await page.getByRole('button', { name: 'Guardar' }).click();
        await fila.getByRole('button', { name: accion, exact: true }).click();
        await expect(fila).toContainText(estado);
    }
});
