import { useCallback, useState } from 'react'
import { NotificationContext } from './notificationContexte'

const STYLES = {
  succes: { classe: 'bg-slate-900 text-white', icone: '✓', duree: 3500 },
  erreur: { classe: 'bg-red-600 text-white', icone: '⚠', duree: 6000 }, // plus long : le temps de lire
  info: { classe: 'bg-white text-slate-800 ring-1 ring-slate-200', icone: 'ℹ', duree: 4500 },
}

let prochainId = 1

/**
 * Fournit notifier(message, type) à toute l'application.
 * Les notifications s'empilent en bas à droite et disparaissent seules.
 */
export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([])

  const fermer = useCallback((id) => {
    setNotifications((liste) => liste.filter((n) => n.id !== id))
  }, [])

  const notifier = useCallback(
    (message, type = 'succes') => {
      const id = prochainId++
      // 3 notifications maximum à l'écran : on garde les plus récentes
      setNotifications((liste) => [...liste.slice(-2), { id, message, type }])
      setTimeout(() => fermer(id), STYLES[type].duree)
    },
    [fermer],
  )

  return (
    <NotificationContext.Provider value={notifier}>
      {children}
      {/* aria-live : les lecteurs d'écran annoncent les nouveaux messages */}
      <div
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end"
        aria-live="polite"
      >
        {notifications.map((n) => {
          const style = STYLES[n.type]
          return (
            <div
              key={n.id}
              role={n.type === 'erreur' ? 'alert' : 'status'}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-lg ${style.classe}`}
            >
              <span className="font-bold" aria-hidden="true">
                {style.icone}
              </span>
              <p className="flex-1">{n.message}</p>
              <button
                onClick={() => fermer(n.id)}
                className="-m-1 rounded p-1 opacity-70 hover:opacity-100"
                aria-label="Fermer la notification"
              >
                ✕
              </button>
            </div>
          )
        })}
      </div>
    </NotificationContext.Provider>
  )
}
