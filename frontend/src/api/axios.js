import axios from 'axios'

// Adresse de l'API, lue dans la variable VITE_API_URL (voir frontend/.env.example).
// Vite remplace cette valeur AU MOMENT DU BUILD (npm run dev / npm run build).
// - en local      : non définie => API Django locale sur le port 8000
// - en conteneur  : "/api" (adresse relative) => même domaine que le frontend,
//   l'Ingress Kubernetes redirige /api vers le backend. Une seule image
//   Docker sert ainsi tous les environnements, sans CORS.
export const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api'

// ---------------------------------------------------------------------------
// Jetons JWT stockés dans le localStorage du navigateur
// ---------------------------------------------------------------------------
export const tokens = {
  getAccess: () => localStorage.getItem('access'),
  getRefresh: () => localStorage.getItem('refresh'),
  enregistrer: ({ access, refresh }) => {
    if (access) localStorage.setItem('access', access)
    if (refresh) localStorage.setItem('refresh', refresh)
  },
  effacer: () => {
    localStorage.removeItem('access')
    localStorage.removeItem('refresh')
  },
}

// Fonction appelée quand la session est expirée (définie par AuthContext)
let surDeconnexion = () => {}
export function definirDeconnexion(fonction) {
  surDeconnexion = fonction
}

// ---------------------------------------------------------------------------
// Instance axios utilisée par toute l'application
// ---------------------------------------------------------------------------
const api = axios.create({ baseURL: API_URL })

// 1) Avant chaque requête : ajoute le jeton d'accès dans l'en-tête
api.interceptors.request.use((config) => {
  const access = tokens.getAccess()
  if (access) {
    config.headers.Authorization = `Bearer ${access}`
  }
  return config
})

// Promesse du rafraîchissement en cours : si plusieurs requêtes reçoivent
// une 401 en même temps, elles attendent toutes le même rafraîchissement.
let rafraichissementEnCours = null

async function rafraichirAccess() {
  const refresh = tokens.getRefresh()
  if (!refresh) throw new Error('Aucun jeton de rafraîchissement')
  // On utilise axios "nu" (pas api) pour ne pas repasser par les intercepteurs
  const { data } = await axios.post(`${API_URL}/auth/refresh/`, { refresh })
  tokens.enregistrer(data)
  return data.access
}

// 2) Après chaque réponse : en cas de 401, on rafraîchit le jeton puis on relance la requête
api.interceptors.response.use(
  (reponse) => reponse,
  async (erreur) => {
    const requete = erreur.config
    const estRouteAuth = requete?.url?.includes('/auth/login/') || requete?.url?.includes('/auth/register/')

    // On ne réessaie qu'une seule fois, et jamais pour la connexion / l'inscription
    if (erreur.response?.status !== 401 || !requete || requete._dejaRelancee || estRouteAuth) {
      return Promise.reject(erreur)
    }
    requete._dejaRelancee = true

    try {
      rafraichissementEnCours ??= rafraichirAccess()
        .catch((e) => {
          // Le refresh a expiré ou est invalide : déconnexion, UNE seule fois
          // (même si plusieurs requêtes attendaient ce refresh), et seulement si on était connecté
          const etaitConnecte = tokens.getRefresh() !== null
          tokens.effacer()
          if (etaitConnecte) surDeconnexion()
          throw e
        })
        .finally(() => {
          rafraichissementEnCours = null
        })
      const nouvelAccess = await rafraichissementEnCours
      requete.headers.Authorization = `Bearer ${nouvelAccess}`
      return api(requete) // relance la requête d'origine avec le nouveau jeton
    } catch {
      return Promise.reject(erreur)
    }
  },
)

export default api
