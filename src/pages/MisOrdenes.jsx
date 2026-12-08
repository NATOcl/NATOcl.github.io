import { useEffect, useState } from 'react'
import { api, mensajeError } from '../utils/api'

export function MisOrdenes() {
  const [ordenes, setOrdenes] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    api('/ordenes')
      .then((datos) => setOrdenes(datos || []))
      .catch((err) => setError(mensajeError(err)))
  }, [])

  const accion = async (id, tipo) => {
  try {
    const actualizada = await api(`/ordenes/${id}/${tipo}`, { method: 'PATCH' });
    setOrdenes((prev) => prev.map((o) => (o.id === id ? actualizada : o)));
  } catch (err) {
    setError(mensajeError(err));
  }
};

  return (
    <div className="container py-5">
      <h2 className="mb-4">Mis órdenes</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <table className="table">
        <thead>
          <tr><th>N°</th><th>Estado</th><th>Total</th><th>Acciones</th></tr>
        </thead>
        <tbody>
          {ordenes.map((o) => (
            <tr key={o.id}>
              <td>{o.id}</td>
              <td>{o.estado}</td>
              <td>${o.total}</td>
              <td>{o.estado === 'PENDIENTE' && (
                    <>
                      <button className="btn btn-sm btn-success me-2" onClick={() => accion(o.id, 'pagar')}>Pagar</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => accion(o.id, 'cancelar')}>Cancelar</button>
                    </>
                  )}
                  </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}