import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Chargement from './components/Chargement'
import Layout from './components/Layout'
import { RouteProtegee, RoutePublique } from './components/RouteProtegee'
import { AuthProvider } from './context/AuthContext'
import { NotificationProvider } from './context/NotificationProvider'
import Budgets from './pages/Budgets'
import Categories from './pages/Categories'
import Depenses from './pages/Depenses'
import Login from './pages/Login'
import Profil from './pages/Profil'
import Register from './pages/Register'

// Chargé à la demande : le tableau de bord embarque recharts (bibliothèque lourde),
// inutile de le télécharger sur les pages de connexion.
const Dashboard = lazy(() => import('./pages/Dashboard'))

export default function App() {
  return (
    <BrowserRouter>
      <NotificationProvider>
        <AuthProvider>
          <Routes>
            {/* Pages accessibles uniquement si on N'EST PAS connecté */}
            <Route element={<RoutePublique />}>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>

            {/* Pages accessibles uniquement si on EST connecté, avec sidebar + header */}
            <Route element={<RouteProtegee />}>
              <Route element={<Layout />}>
                <Route
                  path="/"
                  element={
                    <Suspense fallback={<Chargement />}>
                      <Dashboard />
                    </Suspense>
                  }
                />
                <Route path="/depenses" element={<Depenses />} />
                <Route path="/categories" element={<Categories />} />
                <Route path="/budgets" element={<Budgets />} />
                <Route path="/profil" element={<Profil />} />
              </Route>
            </Route>

            {/* Toute autre adresse : retour à l'accueil */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </NotificationProvider>
    </BrowserRouter>
  )
}
