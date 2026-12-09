import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatDH, formatPourcentage } from '../../utils/format'
import InfoBulle from './InfoBulle'

const MAX_PARTS = 7 // au-delà, les plus petites catégories sont regroupées dans l'anneau
const COULEUR_AUTRES = '#94a3b8' // gris neutre pour le regroupement

/** Regroupe les catégories au-delà de MAX_PARTS en une part "Autres catégories". */
function partsAnneau(categories) {
  if (categories.length <= MAX_PARTS) return categories
  const gardees = categories.slice(0, MAX_PARTS - 1)
  const reste = categories.slice(MAX_PARTS - 1)
  return [
    ...gardees,
    {
      categorie_id: 'autres',
      nom: `Autres catégories (${reste.length})`,
      couleur: COULEUR_AUTRES,
      montant: reste.reduce((s, c) => s + c.montant, 0),
      pourcentage: reste.reduce((s, c) => s + (c.pourcentage ?? 0), 0),
    },
  ]
}

function InfoBullePart({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return <InfoBulle titre={p.nom} lignes={[formatDH(p.montant), `${formatPourcentage(p.pourcentage)} du mois`]} />
}

/**
 * Répartition du mois par catégorie : anneau + liste classée (nom, montant, %).
 * La liste nomme chaque part : la couleur n'est jamais le seul moyen de les identifier.
 */
export default function GraphiqueCategories({ categories, total }) {
  if (categories.length === 0) {
    return <p className="py-16 text-center text-sm text-slate-400">Aucune dépense ce mois-ci.</p>
  }
  const parts = partsAnneau(categories)

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      {/* Anneau, avec le total au centre */}
      <div className="relative h-52 w-52 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={parts}
              dataKey="montant"
              nameKey="nom"
              innerRadius="64%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270} // sens des aiguilles d'une montre, en partant du haut
              stroke="#ffffff"
              strokeWidth={2} // espace blanc de 2 px entre les parts
              isAnimationActive={false}
            >
              {parts.map((c) => (
                <Cell key={c.categorie_id} fill={c.couleur} />
              ))}
            </Pie>
            <Tooltip content={<InfoBullePart />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-slate-500">Total</span>
          <span className="text-lg font-semibold">{formatDH(total)}</span>
        </div>
      </div>

      {/* Liste classée : chaque catégorie avec son montant et sa part */}
      <ul className="w-full min-w-0 flex-1 space-y-3">
        {categories.map((c) => (
          <li key={c.categorie_id}>
            <div className="flex items-center gap-2 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.couleur }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-slate-700">{c.nom}</span>
              <span className="font-medium tabular-nums">{formatDH(c.montant)}</span>
              <span className="w-14 text-right tabular-nums text-slate-500">{formatPourcentage(c.pourcentage)}</span>
            </div>
            <div className="mt-1 ml-4.5 h-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: `${c.pourcentage}%`, backgroundColor: c.couleur }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
