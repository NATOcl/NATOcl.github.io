import { useEffect, useState } from 'react'
import { api, mensajeError } from '../utils/api'

export function Vendedor() {
  const [ordenes, setOrdenes] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    api('/ordenes')
      .then((datos) => setOrdenes(datos || []))
      .catch((err) => setError(mensajeError(err)))
  }, [])

  return (
    <div className="container py-5">
      <h2 className="mb-4">Panel de vendedor</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <table className="table">
        <thead>
          <tr><th>N°</th><th>Cliente</th><th>Estado</th><th>Total</th></tr>
        </thead>
        <tbody>
          {ordenes.map((o) => (
            <tr key={o.id}>
              <td>{o.id}</td>
              <td>{o.cliente || o.email}</td>
              <td>{o.estado}</td>
              <td>${o.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}