import { useState, useEffect } from 'react';
import { leerProductos, leerCategorias, suscribirInventario } from '../utils/inventarioStore';

export function useInventario() {
  const [productos, setProductos] = useState(leerProductos);
  const [categorias, setCategorias] = useState(leerCategorias);

  useEffect(
    () =>
      suscribirInventario(() => {
        setProductos(leerProductos());
        setCategorias(leerCategorias());
      }),
    []
  );

  return { productos, categorias };
}