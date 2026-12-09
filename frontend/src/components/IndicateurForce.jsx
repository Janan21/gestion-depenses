import { forceMotDePasse } from '../utils/validation'

// Libellé et couleur selon le score (1 à 4)
const NIVEAUX = {
  1: { texte: 'Très faible', couleur: 'bg-red-500', texteCouleur: 'text-red-600' },
  2: { texte: 'Faible', couleur: 'bg-orange-400', texteCouleur: 'text-orange-600' },
  3: { texte: 'Moyen', couleur: 'bg-yellow-400', texteCouleur: 'text-yellow-700' },
  4: { texte: 'Fort', couleur: 'bg-emerald-500', texteCouleur: 'text-emerald-600' },
}

/** Barre de force du mot de passe, en 4 segments. */
export default function IndicateurForce({ password }) {
  const score = forceMotDePasse(password)
  if (!password) return null
  const niveau = NIVEAUX[Math.max(score, 1)]

  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-colors ${i <= score ? niveau.couleur : 'bg-slate-200'}`}
          />
        ))}
      </div>
      <p className={`mt-1 text-xs ${niveau.texteCouleur}`}>Sécurité : {niveau.texte}</p>
    </div>
  )
}
