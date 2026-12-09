import { createContext, useContext } from 'react'

export const NotificationContext = createContext(null)

/**
 * Affiche un petit message temporaire en bas de l'écran :
 *   const notifier = useNotification()
 *   notifier('Dépense ajoutée')          // succès
 *   notifier('Erreur réseau', 'erreur')  // erreur
 */
export function useNotification() {
  return useContext(NotificationContext)
}
