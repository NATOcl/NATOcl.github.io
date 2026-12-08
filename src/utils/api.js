const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
let renovacion;

export function leerSesion() {
    try {
        return JSON.parse(localStorage.getItem('petcare_session') || 'null');
    } catch {
        return null;
    }
}

function enviar(path, method, body, token) {
    return fetch(`${API_URL}/api/v1${path}`, {
        method,
        headers: {
            ...(body ? { 'Content-Type': 'application/json' } : {}),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
}

async function leerError(res) {
        let detalle = '';
        try { detalle = await res.text(); } catch { /* sin cuerpo */ }
        let mensaje = detalle;
        try {
            const json = JSON.parse(detalle);
            mensaje = json.error || Object.values(json).join('. ') || detalle;
        } catch { /* no era JSON */ }
        const error = new Error(mensaje || `Error ${res.status}`);
        error.status = res.status;
        return error;
}

async function resultado(res) {
    if (!res.ok) throw await leerError(res);
    if (res.status === 204) return null;
    const texto = await res.text();
    return texto ? JSON.parse(texto) : null;
}

function validarTokens({ token, refreshToken }) {
    if (![token, refreshToken].every(valor => typeof valor === 'string' && valor.trim()) || token === refreshToken) {
        throw new Error('El servidor no devolvió dos tokens válidos.');
    }
}

export async function iniciarSesion(credenciales) {
    const datos = await api('/auth/login', { method: 'POST', auth: false, body: credenciales });
    validarTokens(datos);
    const { token, refreshToken, email, rol } = datos;
    const sesion = { token, refreshToken, email, role: String(rol || '').toLowerCase() };
    localStorage.setItem('petcare_session', JSON.stringify(sesion));
    renovacion = undefined;
    return sesion;
}

function esVigente(sesion) {
    const actual = leerSesion();
    return actual?.token === sesion?.token && actual?.refreshToken === sesion?.refreshToken;
}

function cerrarSesion(sesion, error) {
    if (esVigente(sesion)) {
        localStorage.removeItem('petcare_session');
        sessionStorage.setItem('petcare_error_sesion', error.message || 'La sesión ha caducado.');
        window.location.replace('/login');
    }
}

async function renovar(sesion) {
    try {
        if (!sesion?.refreshToken) throw new Error('La sesión no se puede renovar.');
        const res = await enviar('/auth/refresh', 'POST', { refreshToken: sesion.refreshToken });
        const datos = await resultado(res);
        validarTokens(datos);
        if (!esVigente(sesion)) throw new Error('La sesión cambió.');
        const nueva = { ...sesion, token: datos.token, refreshToken: datos.refreshToken };
        localStorage.setItem('petcare_session', JSON.stringify(nueva));
        return nueva;
    } catch (error) {
        cerrarSesion(sesion, error);
        throw error;
    }
}

export async function api(path, { method = 'GET', body, auth = true } = {}) {
    const sesion = auth ? leerSesion() : null;
    let res = await enviar(path, method, body, sesion?.token);
    if (auth && res.status === 401) {
        // Un 401 tardío también puede reutilizar la renovación de la misma sesión.
        if (!renovacion || renovacion.token !== sesion?.token || renovacion.refreshToken !== sesion?.refreshToken) {
            if (!esVigente(sesion)) return resultado(res);
            renovacion = { token: sesion?.token, refreshToken: sesion?.refreshToken, promesa: renovar(sesion) };
        }
        const nueva = await renovacion.promesa;
        if (!esVigente(nueva)) return resultado(res);
        res = await enviar(path, method, body, nueva.token);
        if (res.status === 401) {
            const error = await leerError(res);
            cerrarSesion(nueva, error);
            throw error;
        }
    }
    return resultado(res);
}


export function mensajeError(err) {
    if ([400, 401, 403].includes(err.status)) return err.message;
    return 'No se pudo conectar con el servidor. Intenta nuevamente.';
}
