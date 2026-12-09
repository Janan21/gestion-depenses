import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import Chargement from './Chargement'

/** Pages réservées aux utilisateurs connectés : sinon, redirection vers /login. */
export function RouteProtegee() {
  const { user, chargement, deconnexionVolontaire } = useAuth()
  const location = useLocation()

  if (chargement) return <Chargement />
  if (!user) {
    // On mémorise la page demandée pour y revenir après la connexion
    // (sauf après un clic sur "Déconnexion" : on repartira du tableau de bord)
    const etat = deconnexionVolontaire ? undefined : { depuis: location.pathname }
    return <Navigate to="/login" replace state={etat} />
  }
  return <Outlet />
}

/** Pages de connexion / inscription : inutiles si on est déjà connecté. */
export function RoutePublique() {
  const { user, chargement } = useAuth()
  const location = useLocation()

  if (chargement) return <Chargement />
  // Juste après la connexion : vers la page demandée au départ (sinon le tableau de bord).
  // Même destination que dans Login.jsx, pour ne pas afficher brièvement une autre page.
  if (user) return <Navigate to={location.state?.depuis ?? '/'} replace />
  return <Outlet />
}
