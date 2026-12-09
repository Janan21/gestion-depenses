import { formatDH, formatPourcentage } from '../utils/format'

/** Nom affiché d'un budget : sa catégorie, ou « Budget global ». */
const nomBudget = (b) => (b.categorie_id === null ? 'Budget global' : b.categorie_nom)

/** Encadré d'alerte (orange ou rouge) listant les budgets concernés. */
function Alerte({ type, titre, lignes, action }) {
  const styles =
    type === 'depasse'
      ? { boite: 'border-red-200 bg-red-50 text-red-800', icone: '🚨' }
      : { boite: 'border-orange-200 bg-orange-50 text-orange-800', icone: '⚠️' }
  return (
    <div role="alert" className={`flex gap-3 rounded-2xl border p-4 ${styles.boite}`}>
      <span className="text-lg" aria-hidden="true">
        {styles.icone}
      </span>
      <div className="flex-1">
        <p className="font-semibold">{titre}</p>
        <ul className="mt-1 space-y-0.5 text-sm">
          {lignes.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
      {action}
    </div>
  )
}

/**
 * Alertes de budget à partir de /api/stats/budgets/ :
 * rouge pour les budgets dépassés (> 100 %), orange entre 80 et 100 %.
 * action : élément facultatif affiché à droite (ex : lien vers la page Budgets).
 */
export default function AlertesBudget({ budgets, action }) {
  const depasses = budgets.filter((b) => b.statut === 'depasse')
  const enAttention = budgets.filter((b) => b.statut === 'attention')
  if (depasses.length === 0 && enAttention.length === 0) return null

  return (
    <div className="space-y-3">
      {depasses.length > 0 && (
        <Alerte
          type="depasse"
          titre={depasses.length > 1 ? `${depasses.length} budgets dépassés` : 'Budget dépassé'}
          lignes={depasses.map(
            (b) => `${nomBudget(b)} : dépassement de ${formatDH(-b.restant)} (${formatPourcentage(b.pourcentage)})`,
          )}
          action={action}
        />
      )}
      {enAttention.length > 0 && (
        <Alerte
          type="attention"
          titre={enAttention.length > 1 ? `${enAttention.length} budgets bientôt atteints` : 'Budget bientôt atteint'}
          lignes={enAttention.map(
            (b) => `${nomBudget(b)} : ${formatPourcentage(b.pourcentage)} utilisé, il reste ${formatDH(b.restant)}`,
          )}
          action={depasses.length > 0 ? null : action}
        />
      )}
    </div>
  )
}
