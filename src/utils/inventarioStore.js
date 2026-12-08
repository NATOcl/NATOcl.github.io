import {
  SERVICIOS_MOCK,
  MEDICAMENTOS_MOCK,
  CATEGORIAS_SERVICIOS,
  CATEGORIAS_MEDICAMENTOS,
} from './productosMock.js';

const KEY_PRODUCTOS = 'inventario_productos';
const KEY_CATEGORIAS = 'inventario_categorias';

export const EVENTO_INVENTARIO = 'inventarioActualizado';
export const STOCK_CRITICO = 5;
export const TIPOS = ['servicios', 'medicamentos'];
export const NOMBRE_TIPO = {
  servicios: 'Servicios',
  medicamentos: 'Medicamentos y Vacunas',
};

const STOCK_POR_DEFECTO = 20;
const STOCK_INICIAL_POR_CODIGO = { SV001: 15, VA001: 3, ME001: 2 };
function sembrarProductos() {
  const conTipo = (lista, tipo) =>
    lista.map((p) => ({
      ...p,
      tipo,
      stock: STOCK_INICIAL_POR_CODIGO[p.codigo] ?? STOCK_POR_DEFECTO,
    }));
  return [
    ...conTipo(SERVICIOS_MOCK, 'servicios'),
    ...conTipo(MEDICAMENTOS_MOCK, 'medicamentos'),
  ];
}

function sembrarCategorias() {
  const sinTodos = (lista) => lista.filter((c) => c !== 'Todos');
  return {
    servicios: sinTodos(CATEGORIAS_SERVICIOS),
    medicamentos: sinTodos(CATEGORIAS_MEDICAMENTOS),
  };
}

const memoria = {};

function leer(key, sembrar, valido) {
  try {
    const crudo = localStorage.getItem(key);
    if (crudo) {
      const dato = JSON.parse(crudo);
      if (valido(dato)) return dato;
    }
  } catch {
    if (memoria[key] && valido(memoria[key])) return memoria[key];
  }
  const inicial = sembrar();
  escribir(key, inicial);
  return inicial;
}

function escribir(key, valor) {
  memoria[key] = valor;
  try {
    localStorage.setItem(key, JSON.stringify(valor));
  } catch {
    // sin persistencia, pero la sesión sigue funcionando
  }
}

function avisar() {
  window.dispatchEvent(new Event(EVENTO_INVENTARIO));
}

export function leerProductos() {
  return leer(
    KEY_PRODUCTOS,
    sembrarProductos,
    (d) => Array.isArray(d) && d.every((p) => p && p.codigo && TIPOS.includes(p.tipo))
  );
}

export function leerCategorias() {
  return leer(
    KEY_CATEGORIAS,
    sembrarCategorias,
    (d) => d && TIPOS.every((t) => Array.isArray(d[t]))
  );
}

export const esStockCritico = (p) => Number(p.stock) <= STOCK_CRITICO;

export function resumenInventario(productos = leerProductos()) {
  return {
    totalProductos: productos.length,
    unidades: productos.reduce((s, p) => s + (Number(p.stock) || 0), 0),
    criticos: productos.filter(esStockCritico).length,
  };
}

export function guardarProducto(producto) {
  const lista = leerProductos();
  const idx = lista.findIndex((p) => p.codigo === producto.codigo);
  if (idx === -1) lista.push(producto);
  else lista[idx] = producto;
  escribir(KEY_PRODUCTOS, lista);
  avisar();
}

export function eliminarProducto(codigo) {
  escribir(KEY_PRODUCTOS, leerProductos().filter((p) => p.codigo !== codigo));
  avisar();
}

// items = [{ codigo, cantidad }]. El stock nunca baja de 0.
export function descontarStock(items) {
  const lista = leerProductos();
  items.forEach(({ codigo, cantidad }) => {
    const p = lista.find((x) => x.codigo === codigo);
    if (p) p.stock = Math.max(0, (Number(p.stock) || 0) - (Number(cantidad) || 0));
  });
  escribir(KEY_PRODUCTOS, lista);
  avisar();
}

export function restablecerInventario() {
  escribir(KEY_PRODUCTOS, sembrarProductos());
  escribir(KEY_CATEGORIAS, sembrarCategorias());
  avisar();
}

const mismoNombre = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function agregarCategoria(tipo, nombre) {
  const limpio = nombre.trim();
  const cats = leerCategorias();
  if (!limpio || mismoNombre(limpio, 'Todos')) return false;
  if (cats[tipo].some((c) => mismoNombre(c, limpio))) return false;
  cats[tipo] = [...cats[tipo], limpio];
  escribir(KEY_CATEGORIAS, cats);
  avisar();
  return true;
}

export function renombrarCategoria(tipo, viejo, nuevo) {
  const limpio = nuevo.trim();
  const cats = leerCategorias();
  if (!limpio || mismoNombre(limpio, 'Todos')) return false;
  if (cats[tipo].some((c) => c !== viejo && mismoNombre(c, limpio))) return false;
  cats[tipo] = cats[tipo].map((c) => (c === viejo ? limpio : c));
  escribir(KEY_CATEGORIAS, cats);
  escribir(
    KEY_PRODUCTOS,
    leerProductos().map((p) =>
      p.tipo === tipo && p.categoria === viejo ? { ...p, categoria: limpio } : p
    )
  );
  avisar();
  return true;
}

export function suscribirInventario(callback) {
  const onStorage = (e) => {
    if (e.key === null || e.key === KEY_PRODUCTOS || e.key === KEY_CATEGORIAS) callback();
  };
  window.addEventListener(EVENTO_INVENTARIO, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENTO_INVENTARIO, callback);
    window.removeEventListener('storage', onStorage);
  };
}
