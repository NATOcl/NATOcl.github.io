// main.jsx
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider  } from "react-router-dom";
import { Root } from './components/Root.jsx'
import { Home } from './pages/Home'
import { Nosotros } from "./pages/Nosotros";
import { Contacto} from "./pages/Contacto.jsx";
import { Login} from "./pages/Login.jsx";
import { Blogs } from "./pages/Blogs.jsx";
import { Registro } from "./pages/Registro.jsx";
import { Productos } from "./pages/Productos.jsx";
import { Carrito} from "./pages/Carrito.jsx";

import 'bootstrap/dist/css/bootstrap.min.css'
import './index.css'
import {UserProfile} from "./pages/UserProfile.jsx";
import Admin from './pages/Admin/Admin.jsx';
import { RutaProtegida } from './components/Ruta.jsx';
import { MisOrdenes } from './pages/MisOrdenes.jsx';
import { Vendedor } from './pages/Vendedor.jsx';
const router = createBrowserRouter([
    {
        path: '/',
        element: <Root />,
        children: [
            {index: true,element: <Home/>},
            {path: 'blogs', element: <Blogs/>},
            {path: 'registro', element: <Registro/>},
            {path: 'nosotros',element: <Nosotros/>},
            {path: 'contacto', element: <Contacto/>},
            {path: 'login', element: <Login/>},
            {path: 'productos', element: <Productos/>},
            {path: 'users/:userId',element: <RutaProtegida roles={['cliente','vendedor','admin']}><UserProfile /></RutaProtegida>},
            {path: 'mi-perfil',element: <RutaProtegida roles={['cliente']}><UserProfile /></RutaProtegida>},
            {path: 'carrito', element: <RutaProtegida roles={['cliente','admin']}><Carrito /></RutaProtegida>},
            {path: 'mis-ordenes', element: <RutaProtegida roles={['cliente']}><MisOrdenes /></RutaProtegida>},
            {path: 'vendedor', element: <RutaProtegida roles={['vendedor','admin']}><Vendedor /></RutaProtegida>},

        ],
    },
    { path: '/admin', element: <RutaProtegida roles={['admin']}><Admin /></RutaProtegida> }
])

createRoot(document.getElementById('root')).render(
    <RouterProvider router={router} />
)
