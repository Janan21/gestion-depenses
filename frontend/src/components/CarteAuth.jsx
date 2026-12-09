import { IconeCoche } from './Icones'

const POINTS_FORTS = [
  'Enregistrez vos dépenses en quelques secondes',
  'Visualisez où part votre argent, catégorie par catégorie',
  'Fixez des budgets mensuels et recevez des alertes',
]

function Logo({ clair = false }) {
  return (
    <span className={`text-xl font-bold tracking-tight ${clair ? 'text-white' : 'text-slate-900'}`}>
      💰 Mes<span className={clair ? 'text-emerald-200' : 'text-emerald-600'}>Dépenses</span>
    </span>
  )
}

/**
 * Mise en page des pages Connexion / Inscription :
 * panneau de présentation à gauche (grand écran uniquement), formulaire à droite.
 */
export default function CarteAuth({ titre, sousTitre, children, pied }) {
  return (
    <div className="flex min-h-screen bg-white">
      {/* Panneau de présentation (masqué sur mobile et tablette) */}
      <aside className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-800 p-12 text-white lg:flex">
        {/* Cercles décoratifs en arrière-plan */}
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10" aria-hidden="true" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-white/5" aria-hidden="true" />

        <Logo clair />
        <div className="relative max-w-md">
          <h2 className="text-4xl font-semibold leading-tight">Reprenez le contrôle de votre budget.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS_FORTS.map((point) => (
              <li key={point} className="flex items-start gap-3 text-emerald-50">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15">
                  <IconeCoche className="h-3.5 w-3.5" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-emerald-100/80">Toutes vos dépenses en dirhams (DH).</p>
      </aside>

      {/* Formulaire */}
      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{titre}</h1>
          <p className="mt-2 text-sm text-slate-500">{sousTitre}</p>
          <div className="mt-8">{children}</div>
          {pied && <p className="mt-8 text-center text-sm text-slate-500">{pied}</p>}
        </div>
      </main>
    </div>
  )
}
