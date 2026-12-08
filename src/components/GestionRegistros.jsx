import { useEffect, useState } from 'react'
import { api, mensajeError } from '../utils/api'

// El cuarto valor indica un campo opcional. Las relaciones se envían por id.
const campos = {
  clientes: [['nombre', 'Nombre'], ['apellido', 'Apellido'], ['rut', 'RUT'], ['email', 'Correo', 'email'], ['telefono', 'Teléfono'], ['direccion', 'Dirección', 'text', true]],
  mascotas: [['nombre', 'Nombre'], ['especie', 'Especie'], ['cliente', 'ID de cliente', 'relacion'], ['raza', 'Raza', 'text', true], ['fechaNacimiento', 'Fecha de nacimiento', 'date', true], ['peso', 'Peso (kg)', 'decimal', true], ['numeroMicrochip', 'Microchip', 'text', true]],
  citas: [['fechaHora', 'Fecha y hora', 'datetime-local'], ['mascota', 'ID de mascota', 'relacion'], ['veterinario', 'ID de veterinario', 'relacion'], ['motivo', 'Motivo'], ['estado', 'Estado', ['PENDIENTE', 'CONFIRMADA', 'COMPLETADA', 'CANCELADA']]],
  servicios: [['nombre', 'Nombre'], ['descripcion', 'Descripción', 'text', true], ['precio', 'Precio', 'decimal']],
  veterinarios: [['nombre', 'Nombre'], ['apellido', 'Apellido'], ['numeroMatricula', 'Matrícula'], ['especialidad', 'Especialidad', 'text', true], ['telefono', 'Teléfono', 'text', true], ['email', 'Correo', 'email', true]],
  ordenes: [['cliente', 'ID de cliente', 'relacion'], ['metodoPago', 'Método de pago', ['EFECTIVO', 'TARJETA', 'TRANSFERENCIA']]],
}

function Formulario({ recurso, registro, propio, ocupado, guardar, cancelar }) {
  const [items, setItems] = useState(() => registro.items?.map(i => ({ servicioId: i.servicio.id, cantidad: i.cantidad })) || [{ servicioId: '', cantidad: 1 }])
  function enviar(evento) {
    evento.preventDefault()
    const entradas = new FormData(evento.currentTarget)
    const body = {}
    for (const [clave, , tipo] of campos[recurso]) {
      const valor = String(entradas.get(clave) || '').trim()
      if (tipo === 'relacion') body[clave] = { id: Number(valor) }
      else if (tipo === 'decimal') body[clave] = valor ? Number(valor) : null
      else body[clave] = valor || null
    }
    if (recurso === 'ordenes') {
      body.clienteId = body.cliente.id
      delete body.cliente
      body.items = items.map(i => ({ servicioId: Number(i.servicioId), cantidad: Number(i.cantidad) }))
    }
    guardar(body)
  }
  function cambiarItem(indice, clave, valor) {
    setItems(items.map((item, i) => i === indice ? { ...item, [clave]: valor } : item))
  }
  return <form onSubmit={enviar} className="card card-body mb-3">
    <fieldset disabled={ocupado}>
      <legend>{registro.id ? `Editar #${registro.id}` : 'Nuevo registro'}</legend>
      {campos[recurso].map(([clave, etiqueta, tipo = 'text', opcional]) => {
        const valor = tipo === 'relacion' ? registro[clave]?.id : registro[clave]
        const numerico = tipo === 'decimal' || tipo === 'relacion'
        return <label key={clave} className="d-block mb-2">{etiqueta}
          {Array.isArray(tipo)
            ? <select className="form-select" name={clave} defaultValue={valor || tipo[0]}>{tipo.map(v => <option key={v}>{v}</option>)}</select>
            : <input className="form-control" name={clave} type={numerico ? 'number' : tipo}
                min={tipo === 'relacion' ? 1 : numerico ? 0 : undefined} step={tipo === 'decimal' ? 'any' : undefined}
                defaultValue={valor ?? ''} readOnly={propio && clave === 'email'} required={!opcional} />}
        </label>
      })}
      {recurso === 'ordenes' && <>
        {items.map((item, i) => <div key={i} className="d-flex gap-2 align-items-end mb-2">
          <label>ID de servicio<input className="form-control" type="number" required min="1" value={item.servicioId} onChange={e => cambiarItem(i, 'servicioId', e.target.value)} /></label>
          <label>Cantidad<input className="form-control" type="number" required min="1" value={item.cantidad} onChange={e => cambiarItem(i, 'cantidad', e.target.value)} /></label>
          <button type="button" disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))}>Quitar</button>
        </div>)}
        <button type="button" onClick={() => setItems([...items, { servicioId: '', cantidad: 1 }])}>Añadir servicio</button>
      </>}
      <div className="mt-3 d-flex gap-2"><button className="btn btn-primary">Guardar</button><button type="button" className="btn btn-secondary" onClick={cancelar}>Volver</button></div>
    </fieldset>
  </form>
}

export function GestionRegistros({ recurso, rol, perfilId }) {
  const [filas, setFilas] = useState([])
  const [edicion, setEdicion] = useState(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [cargando, setCargando] = useState(true)
  const propio = recurso === 'clientes' && rol === 'cliente'
  const orden = recurso === 'ordenes'
  const consulta = rol === 'vendedor' && ['servicios', 'veterinarios'].includes(recurso)
  const ruta = `/${recurso}`
  useEffect(() => {
    let activa = true
    api(ruta).then(datos => {
      if (activa) setFilas(perfilId ? datos.filter(d => String(d.id) === perfilId) : datos)
    }).catch(err => { if (activa) setError(mensajeError(err)) })
      .finally(() => { if (activa) setCargando(false) })
    return () => { activa = false }
  }, [ruta, perfilId])

  async function modificar(method, registro, body, accion) {
    if (ocupado) return
    if (method === 'DELETE' && !window.confirm(`¿Eliminar el registro #${registro.id}?`)) return
    setOcupado(true)
    setError('')
    try {
      const destino = registro.id ? `${ruta}/${registro.id}` : ruta
      const resultado = await api(accion ? `${destino}/${accion}` : destino, { method, body })
      setFilas(prev => {
        if (method === 'DELETE') return prev.filter(f => f.id !== registro.id)
        if (method === 'POST') return [...prev, resultado]
        return prev.map(f => f.id === registro.id ? resultado : f)
      })
      setEdicion(null)
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setOcupado(false)
    }
  }
  const columnas = orden ? [['cliente', 'Cliente'], ['estado', 'Estado'], ['total', 'Total']] : campos[recurso]
  return <section>
    {error && <div role="alert" className="alert alert-danger">{error}</div>}
    {edicion ? <Formulario key={edicion.id || 'nuevo'} recurso={recurso} registro={edicion} propio={propio}
      cancelar={() => setEdicion(null)} ocupado={ocupado} guardar={body => modificar(edicion.id ? 'PUT' : 'POST', edicion, body)} />
      : !consulta && !propio && !cargando && <button className="btn btn-primary mb-3" onClick={() => setEdicion({})}>Nuevo registro</button>}
    {cargando ? <p>Cargando…</p> : <div className="table-responsive"><table className="table">
      <thead><tr><th>ID</th>{columnas.map(([k, label]) => <th key={k}>{label}</th>)}{!consulta && <th>Acciones</th>}</tr></thead>
      <tbody>{filas.map(f => <tr key={f.id}><td>{f.id}</td>
        {columnas.map(([k]) => {
          const valor = f[k]
          return <td key={k}>{valor && typeof valor === 'object' ? `#${valor.id} ${valor.nombre || valor.email || ''}` : valor ?? '—'}</td>
        })}
        {!consulta && <td>{orden && <details>
          <summary>Ver boleta</summary>
          <p>{f.fechaCreacion} · {f.metodoPago} · {f.cliente?.email}</p>
          <ul>{f.items?.map(item => <li key={item.id}>
            {item.servicio?.nombre} × {item.cantidad}: ${item.subtotal}
          </li>)}</ul>
        </details>}<fieldset disabled={ocupado || !!edicion} className="d-flex gap-1">
          {(!orden || f.estado === 'PENDIENTE') && <button onClick={() => setEdicion(f)}>Editar</button>}
          {!orden && !propio && (recurso !== 'clientes' || rol === 'admin') && <button onClick={() => modificar('DELETE', f)}>Eliminar</button>}
          {orden && f.estado === 'PENDIENTE' && <>
            <button onClick={() => modificar('PATCH', f, undefined, 'pagar')}>Pagar</button>
            <button onClick={() => modificar('PATCH', f, undefined, 'cancelar')}>Cancelar</button>
          </>}
        </fieldset></td>}
      </tr>)}</tbody>
    </table>{!filas.length && !error && <p>No hay registros disponibles.</p>}</div>}
  </section>
}
