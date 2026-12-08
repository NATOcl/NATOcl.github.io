import { useState, useEffect, useMemo, useCallback } from 'react';
import { useInventario } from './useInventario';
import { agregarProducto } from '../utils/carritoMock';

const normalizarTexto = (texto = '') => {
  return String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function useProductos() {
  const [tab, setTab]             = useState('servicios');
  const [categoria, setCategoria] = useState('Todos');
  const [busqueda, setBusqueda]   = useState('');
  const [agregado, setAgregado]   = useState(null);

  const { productos: inventario, categorias: categoriasInventario } = useInventario();

  useEffect(() => { setCategoria('Todos'); }, [tab]);

  const esServicios = tab === 'servicios';
  const categorias  = useMemo(
    () => ['Todos', ...categoriasInventario[tab]],
    [categoriasInventario, tab]
  );

  const filtrados = useMemo(() => {
    const q = normalizarTexto(busqueda.trim());

    return inventario.filter((p) => {
      const okTipo = p.tipo === tab;
      const okCat = categoria === 'Todos' || p.categoria === categoria;
      const okBus = q === '' ||
        normalizarTexto(p.nombre).includes(q) ||
        normalizarTexto(p.codigo).includes(q);
      return okTipo && okCat && okBus;
    });
  }, [inventario, tab, categoria, busqueda]);

  const agregar = useCallback((producto) => {
    if (producto.stock <= 0) return;
    agregarProducto(producto);
    setAgregado(producto.codigo);
    setTimeout(
      () => setAgregado((actual) => (actual === producto.codigo ? null : actual)),
      1200
    );
  }, []);

  return {
    tab, categoria, busqueda, cargando: false, error: null, agregado,
    esServicios, categorias, filtrados,
    setTab, setCategoria, setBusqueda, agregar,
  };
}