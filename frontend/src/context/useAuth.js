import { useContext } from 'react'
import { AuthContext } from './authContexte'

/**
 * Accès à l'authentification depuis n'importe quel composant :
 *   const { user, login, register, logout, chargement } = useAuth()
 */
export function useAuth() {
  const contexte = useContext(AuthContext)
  if (!contexte) {
    throw new Error('useAuth doit être utilisé à l’intérieur de <AuthProvider>')
  }
  return contexte
}
