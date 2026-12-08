import { useParams } from 'react-router-dom'
import { GestionRegistros } from '../components/GestionRegistros'
import { leerSesion } from '../utils/api'

export function UserProfile() {
  const { userId } = useParams()
  return <main className="container py-5">
    <h1>Ficha de cliente</h1>
    <GestionRegistros key={userId || 'propia'} recurso="clientes" rol={leerSesion().role} perfilId={userId} />
  </main>
}
