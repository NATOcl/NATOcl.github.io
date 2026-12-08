import { useState } from 'react'
import { leerSesion } from '../utils/api'
import { GestionRegistros } from '../components/GestionRegistros'

export function Vendedor() {
  const [recurso, setRecurso] = useState('ordenes')
  const { role } = leerSesion()
  const secciones = { ordenes: 'Órdenes', clientes: 'Clientes', mascotas: 'Mascotas', citas: 'Citas', servicios: 'Servicios', veterinarios: 'Veterinarios' }
  return <main className="container py-5">
    <h1>{role === 'admin' ? 'Gestión veterinaria' : 'Panel de vendedor'}</h1>
    <nav aria-label="Gestión veterinaria" className="d-flex flex-wrap gap-2 my-3">
      {Object.entries(secciones).map(([clave, titulo]) => <button key={clave} aria-pressed={recurso === clave}
        className={recurso === clave ? 'btn btn-primary' : 'btn btn-outline-primary'} onClick={() => setRecurso(clave)}>{titulo}</button>)}
    </nav>
    <h2>{secciones[recurso]}</h2>
    <GestionRegistros key={recurso} recurso={recurso} rol={role} />
  </main>
}
