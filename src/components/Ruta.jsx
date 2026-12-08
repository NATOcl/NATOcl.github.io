import { Navigate } from 'react-router-dom';
import { leerSesion } from '../utils/api';

export function RutaProtegida({ roles, children }) {
  const sesion = leerSesion();
  if (!sesion?.token) return <Navigate to="/login" replace />;
  if (!roles.includes(sesion.role)) return <Navigate to="/" replace />;
  return children;
}
