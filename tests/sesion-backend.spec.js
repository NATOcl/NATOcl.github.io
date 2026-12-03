import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';

test('renueva la sesión contra Spring Boot y vuelve al login si el refresh es inválido', async ({ page, request }) => {
    test.skip(process.env.PETCARE_BACKEND_LOCAL !== '1', 'Requiere el backend de pruebas en el puerto 8080.');
    const base = 'http://127.0.0.1:8080/api/v1';
    const email = `sesion-${randomUUID()}@example.com`;
    const password = randomUUID();
    const alta = await request.post(`${base}/auth/register`, { data: { email, password } });
    expect(alta.status()).toBe(201);
    await page.goto('/login');
    // Impide que las credenciales de prueba se envíen a un backend remoto.
    await page.route('**/api/v1/**', route => route.request().url().startsWith(`${base}/`)
        ? route.continue() : route.abort());
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: /ingresar/i }).click();
    await expect(page).toHaveURL(/\/productos$/);
    await page.reload();
    const trasRecarga = await page.evaluate(async () => {
        const { api, leerSesion } = await import('/src/utils/api.js');
        return { email: leerSesion()?.email, mascotas: await api('/mascotas') };
    });
    expect(trasRecarga).toEqual({ email, mascotas: [] });

    const anterior = await page.evaluate(() => {
        const datos = JSON.parse(localStorage.getItem('petcare_session'));
        localStorage.setItem('petcare_session', JSON.stringify({ ...datos, token: 'acceso-invalido' }));
        return datos;
    });
    const secuencia = [];
    page.on('response', res => {
        if (res.url().startsWith(base)) secuencia.push([res.url().slice(base.length), res.status()]);
    });
    const refresh = page.waitForResponse(`${base}/auth/refresh`);
    const reintento = page.waitForResponse(res => res.url() === `${base}/mascotas` && res.status() === 200);
    const mascotas = await page.evaluate(async () => (await import('/src/utils/api.js')).api('/mascotas'));
    expect(mascotas).toEqual([]);
    const respuesta = await refresh;
    expect(await respuesta.request().headerValue('authorization')).toBeNull();
    expect(respuesta.request().postDataJSON()).toEqual({ refreshToken: anterior.refreshToken });
    const nuevos = await respuesta.json();
    const guardados = await page.evaluate(() => JSON.parse(localStorage.getItem('petcare_session')));
    expect(guardados.token === nuevos.token && guardados.refreshToken === nuevos.refreshToken).toBe(true);
    expect(await (await reintento).request().headerValue('authorization') === `Bearer ${nuevos.token}`).toBe(true);
    expect(secuencia).toEqual([['/mascotas', 401], ['/auth/refresh', 200], ['/mascotas', 200]]);

    await page.evaluate(async () => {
        localStorage.setItem('petcare_session', JSON.stringify({ token: 'acceso-invalido', refreshToken: 'refresh-invalido' }));
        const { api } = await import('/src/utils/api.js');
        void api('/mascotas').catch(() => {});
    });
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('petcare_session'))).toBeNull();
    expect(secuencia.slice(3)).toEqual([['/mascotas', 401], ['/auth/refresh', 401]]);
});
