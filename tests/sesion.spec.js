import { test, expect } from '@playwright/test';

const tokens = { token: 'acceso-1', refreshToken: 'renovacion-1' };
const nuevos = { token: 'acceso-2', refreshToken: 'renovacion-2' };
const perfil = { email: 'cliente@example.com', role: 'cliente' };

async function entrar(page) {
    await page.route('**/api/v1/auth/login', route => route.fulfill({
        json: { ...tokens, email: perfil.email, rol: 'CLIENTE' },
    }));
    await page.goto('/login');
    await page.locator('#email').fill(perfil.email);
    await page.locator('#password').fill('clave-prueba');
    await page.getByRole('button', { name: /ingresar/i }).click();
    await expect(page).toHaveURL(/\/productos$/);
    expect(await sesion(page)).toEqual({ ...perfil, ...tokens });
}

function sesion(page) {
    return page.evaluate(() => JSON.parse(localStorage.getItem('petcare_session')));
}

test('dos peticiones con 401 comparten el refresh y repiten el POST original', async ({ page }) => {
    await entrar(page);
    let renovaciones = 0;
    await page.route('**/api/v1/auth/refresh', async route => {
        renovaciones++;
        const req = route.request();
        expect(req.method()).toBe('POST');
        expect(req.postDataJSON()).toEqual({ refreshToken: tokens.refreshToken });
        expect(await req.headerValue('authorization')).toBeNull();
        await route.fulfill({ json: nuevos });
    });
    const cabeceras = [];
    await page.route('**/api/v1/recurso', async route => {
        const req = route.request();
        expect(req.method()).toBe('POST');
        expect(req.postDataJSON()).toEqual({ cantidad: 2 });
        const bearer = await req.headerValue('authorization');
        cabeceras.push(bearer);
        await route.fulfill({ status: bearer === 'Bearer acceso-2' ? 200 : 401, json: { recibido: true } });
    });
    const respuestas = await page.evaluate(async () => {
        const { api } = await import('/src/utils/api.js');
        const guardar = () => api('/recurso', { method: 'POST', body: { cantidad: 2 } });
        return Promise.all([guardar(), guardar()]);
    });
    expect(respuestas).toEqual([{ recibido: true }, { recibido: true }]);
    expect(cabeceras.sort()).toEqual(['Bearer acceso-1', 'Bearer acceso-1', 'Bearer acceso-2', 'Bearer acceso-2']);
    expect(renovaciones).toBe(1);
    expect(await sesion(page)).toEqual({ ...perfil, ...nuevos });
});

for (const caso of ['refresh rechazado', 'segundo 401', 'sesión antigua']) {
    test(`${caso}: borra la sesión y vuelve al login`, async ({ page }) => {
        await entrar(page);
        if (caso === 'sesión antigua') {
            await page.evaluate(() => localStorage.setItem('petcare_session', JSON.stringify({ token: 'antiguo' })));
        }
        let renovaciones = 0;
        let intentos = 0;
        await page.route('**/api/v1/auth/refresh', route => {
            renovaciones++;
            return route.fulfill({ status: caso === 'refresh rechazado' ? 401 : 200, json: nuevos });
        });
        await page.route('**/api/v1/recurso', route => {
            intentos++;
            return route.fulfill({ status: 401, body: '' });
        });
        await page.evaluate(async () => {
            const { api } = await import('/src/utils/api.js');
            void api('/recurso').catch(() => {});
        });
        await expect(page).toHaveURL(/\/login$/);
        expect(await sesion(page)).toBeNull();
        expect(renovaciones).toBe(caso === 'sesión antigua' ? 0 : 1);
        expect(intentos).toBe(caso === 'segundo 401' ? 2 : 1);
    });
}
