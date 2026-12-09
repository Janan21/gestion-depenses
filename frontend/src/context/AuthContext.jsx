import { useCallback, useEffect, useMemo, useState } from 'react'
import api, { definirDeconnexion, tokens } from '../api/axios'
import { AuthContext } from './authContexte'
import { useNotification } from './notificationContexte'

/** Fournit { user, chargement, login, register, logout, majUtilisateur } à toute l'application. */
export function AuthProvider({ children }) {
  const notifier = useNotification()
  const [user, setUser] = useState(null)
  // true tant qu'on ne sait pas encore si l'utilisateur est connecté (au chargement de la page)
  const [chargement, setChargement] = useState(() => Boolean(tokens.getAccess()))
  // true si l'utilisateur a cliqué sur "Déconnexion" (on ne mémorise pas alors la page en cours)
  const [deconnexionVolontaire, setDeconnexionVolontaire] = useState(false)

  /** volontaire = false quand la session a expiré (on reviendra ensuite à la même page). */
  const logout = useCallback((volontaire = true) => {
    tokens.effacer()
    setDeconnexionVolontaire(volontaire)
    setUser(null)
  }, [])

  // Au démarrage : si un jeton est déjà stocké, on récupère l'utilisateur
  useEffect(() => {
    // Si le refresh échoue (session expirée), axios appelle cette fonction
    definirDeconnexion(() => {
      logout(false)
      notifier('Votre session a expiré. Reconnectez-vous.', 'info')
    })

    if (!tokens.getAccess()) return
    let annule = false // évite de modifier l'état si le composant a disparu entre-temps
    api
      .get('/auth/me/')
      .then(({ data }) => !annule && setUser(data))
      .catch(() => !annule && logout(false))
      .finally(() => !annule && setChargement(false))
    return () => {
      annule = true
    }
  }, [logout, notifier])

  const login = useCallback(async (username, password) => {
    const { data } = await api.post('/auth/login/', { username, password })
    tokens.enregistrer(data) // { access, refresh }
    const { data: utilisateur } = await api.get('/auth/me/')
    setDeconnexionVolontaire(false)
    setUser(utilisateur)
    return utilisateur
  }, [])

  // Inscription puis connexion automatique
  const register = useCallback(
    async ({ username, email, password }) => {
      await api.post('/auth/register/', { username, email, password })
      return login(username, password)
    },
    [login],
  )

  // Après une modification du profil (ex : nouvel email)
  const majUtilisateur = useCallback((utilisateur) => setUser(utilisateur), [])

  // useMemo : évite de recréer l'objet (et de re-rendre les composants) à chaque rendu
  const valeur = useMemo(
    () => ({ user, chargement, deconnexionVolontaire, login, register, logout, majUtilisateur }),
    [user, chargement, deconnexionVolontaire, login, register, logout, majUtilisateur],
  )

  return <AuthContext.Provider value={valeur}>{children}</AuthContext.Provider>
}
