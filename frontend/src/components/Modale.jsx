import { useEffect } from 'react'
import { IconeFermer } from './Icones'

/**
 * Fenêtre modale : fond sombre, fermeture avec Échap, clic à l'extérieur ou bouton ✕.
 * Affichée uniquement si ouverte = true.
 */
export default function Modale({ ouverte, fermer, titre, children, largeur = 'max-w-md' }) {
  // Touche Échap = fermer
  useEffect(() => {
    if (!ouverte) return
    const surTouche = (e) => e.key === 'Escape' && fermer()
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [ouverte, fermer])

  if (!ouverte) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={fermer} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-modale"
        className={`relative max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl ${largeur}`}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="titre-modale" className="text-lg font-semibold text-slate-900">
            {titre}
          </h2>
          <button
            onClick={fermer}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fermer"
          >
            <IconeFermer />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
