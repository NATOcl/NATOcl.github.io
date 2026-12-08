import { describe, it, expect } from 'vitest';
import {
  SERVICIOS_MOCK,
  MEDICAMENTOS_MOCK,
  CATEGORIAS_SERVICIOS,
  CATEGORIAS_MEDICAMENTOS,
} from '../utils/productosMock';
import { leerProductos, guardarProducto } from '../utils/inventarioStore';

describe('SERVICIOS_MOCK', () => {
  it('es un array no vacío', () => {
    expect(Array.isArray(SERVICIOS_MOCK)).toBe(true);
    expect(SERVICIOS_MOCK.length).toBeGreaterThan(0);
  });

  it('cada servicio tiene los campos obligatorios', () => {
    SERVICIOS_MOCK.forEach((s) => {
      expect(s).toHaveProperty('codigo');
      expect(s).toHaveProperty('nombre');
      expect(s).toHaveProperty('especie');
      expect(s).toHaveProperty('duracion');
      expect(s).toHaveProperty('precio');
      expect(s).toHaveProperty('categoria');
    });
  });

  it('todos los códigos son únicos', () => {
    const codigos = SERVICIOS_MOCK.map((s) => s.codigo);
    expect(new Set(codigos).size).toBe(codigos.length);
  });

  it('todos los precios son números positivos', () => {
    SERVICIOS_MOCK.forEach((s) => {
      expect(typeof s.precio).toBe('number');
      expect(s.precio).toBeGreaterThan(0);
    });
  });

  it('todas las categorías son válidas', () => {
    SERVICIOS_MOCK.forEach((s) => {
      expect(CATEGORIAS_SERVICIOS).toContain(s.categoria);
    });
  });

  it('contiene al menos 2 vacunas', () => {
    const vacunas = SERVICIOS_MOCK.filter((s) => s.categoria === 'Vacunación');
    expect(vacunas.length).toBeGreaterThanOrEqual(2);
  });
});

describe('MEDICAMENTOS_MOCK', () => {
  it('es un array no vacío', () => {
    expect(Array.isArray(MEDICAMENTOS_MOCK)).toBe(true);
    expect(MEDICAMENTOS_MOCK.length).toBeGreaterThan(0);
  });

  it('cada medicamento tiene los campos obligatorios', () => {
    MEDICAMENTOS_MOCK.forEach((m) => {
      expect(m).toHaveProperty('codigo');
      expect(m).toHaveProperty('nombre');
      expect(m).toHaveProperty('especie');
      expect(m).toHaveProperty('presentacion');
      expect(m).toHaveProperty('precio');
      expect(m).toHaveProperty('categoria');
    });
  });

  it('todos los códigos son únicos', () => {
    const codigos = MEDICAMENTOS_MOCK.map((m) => m.codigo);
    expect(new Set(codigos).size).toBe(codigos.length);
  });

  it('todas las categorías son válidas', () => {
    MEDICAMENTOS_MOCK.forEach((m) => {
      expect(CATEGORIAS_MEDICAMENTOS).toContain(m.categoria);
    });
  });
});

describe('CATEGORIAS_SERVICIOS', () => {
  it('incluye "Todos"', () => {
    expect(CATEGORIAS_SERVICIOS).toContain('Todos');
  });

  it('incluye las categorías usadas en SERVICIOS_MOCK', () => {
    const usadas = new Set(SERVICIOS_MOCK.map((s) => s.categoria));
    usadas.forEach((cat) => {
      expect(CATEGORIAS_SERVICIOS).toContain(cat);
    });
  });
});

describe('CATEGORIAS_MEDICAMENTOS', () => {
  it('incluye "Todos"', () => {
    expect(CATEGORIAS_MEDICAMENTOS).toContain('Todos');
  });

  it('incluye las categorías usadas en MEDICAMENTOS_MOCK', () => {
    const usadas = new Set(MEDICAMENTOS_MOCK.map((m) => m.categoria));
    usadas.forEach((cat) => {
      expect(CATEGORIAS_MEDICAMENTOS).toContain(cat);
    });
  });
});

describe('inventario utilizado por el catálogo', () => {
  it.each([['servicios', SERVICIOS_MOCK], ['medicamentos', MEDICAMENTOS_MOCK]])(
    'carga los códigos del catálogo de %s', (tipo, iniciales) => {
      const productos = leerProductos().filter(p => p.tipo === tipo);
      expect(productos.map(p => p.codigo)).toEqual(iniciales.map(p => p.codigo));
    }
  );
  it('incluye existencias para cada producto', () => {
    expect(leerProductos().every(p => Number.isInteger(p.stock) && p.stock >= 0)).toBe(true);
  });
  it('recupera el precio actualizado al volver a leer el inventario', () => {
    const original = leerProductos()[0];
    try {
      guardarProducto({ ...original, precio: original.precio + 100 });
      expect(leerProductos().find(p => p.codigo === original.codigo).precio).toBe(original.precio + 100);
    } finally {
      guardarProducto(original);
    }
  });
});
