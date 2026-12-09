// Blocs gris animés affichés pendant le premier chargement d'une page
// (ils prennent la forme du contenu attendu : pas de saut de mise en page).

/** Un bloc gris animé ; la taille se règle avec className (ex : "h-4 w-32"). */
export function Squelette({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`} aria-hidden="true" />
}

/** Liste de lignes (tableaux, listes de dépenses). carte=false : sans fond (déjà dans une carte). */
export function SqueletteLignes({ nb = 5, carte = true }) {
  return (
    <div
      className={`divide-y divide-slate-100 ${carte ? 'rounded-2xl bg-white shadow-sm' : ''}`}
      role="status"
      aria-label="Chargement"
    >
      {Array.from({ length: nb }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <Squelette className="h-9 w-9 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Squelette className="h-3.5 w-1/3" />
            <Squelette className="h-3 w-1/4" />
          </div>
          <Squelette className="h-4 w-20" />
        </div>
      ))}
    </div>
  )
}

/** Grille de cartes (catégories, budgets, chiffres clés). */
export function SqueletteCartes({ nb = 6, hauteur = 'h-20', colonnes = 'sm:grid-cols-2 xl:grid-cols-3' }) {
  return (
    <div className={`grid gap-4 ${colonnes}`} role="status" aria-label="Chargement">
      {Array.from({ length: nb }, (_, i) => (
        <div key={i} className={`rounded-2xl bg-white p-5 shadow-sm ${hauteur}`}>
          <div className="space-y-3">
            <Squelette className="h-3.5 w-1/2" />
            <Squelette className="h-6 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Tableau de bord : chiffres clés + deux graphiques. */
export function SqueletteTableau() {
  return (
    <div className="space-y-6" role="status" aria-label="Chargement du tableau de bord">
      <SqueletteCartes nb={4} hauteur="h-32" colonnes="sm:grid-cols-2 xl:grid-cols-4" />
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="h-80 rounded-2xl bg-white p-5 shadow-sm xl:col-span-3">
          <Squelette className="h-4 w-48" />
          <div className="mt-8 flex items-center gap-8">
            <Squelette className="h-44 w-44 shrink-0 rounded-full" />
            <div className="flex-1 space-y-4">
              <Squelette className="h-3.5" />
              <Squelette className="h-3.5" />
              <Squelette className="h-3.5 w-4/5" />
            </div>
          </div>
        </div>
        <div className="h-80 rounded-2xl bg-white p-5 shadow-sm xl:col-span-2">
          <Squelette className="h-4 w-40" />
          <Squelette className="mt-8 h-52" />
        </div>
      </div>
    </div>
  )
}
