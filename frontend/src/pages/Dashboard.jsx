import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import { lireErreurs } from '../api/erreurs'
import AlerteErreur from '../components/AlerteErreur'
import AlertesBudget from '../components/AlertesBudget'
import EnTetePage from '../components/EnTetePage'
import SelecteurMois from '../components/SelecteurMois'
import { SqueletteTableau } from '../components/Squelette'
import CarteStat from '../components/tableau/CarteStat'
import GraphiqueCategories from '../components/tableau/GraphiqueCategories'
import GraphiqueEvolution from '../components/tableau/GraphiqueEvolution'
import TableauAccessible from '../components/tableau/TableauAccessible'
import { useAuth } from '../context/useAuth'
import { decalerMois, formatDate, formatDH, formatPourcentage, libelleMois, moisCourant } from '../utils/format'

/** Premier et dernier jour d'un mois AAAA-MM (pour filtrer les dépenses). */
function bornesDuMois(mois) {
  const [annee, m] = mois.split('-').map(Number)
  const dernierJour = new Date(annee, m, 0).getDate()
  return { date_debut: `${mois}-01`, date_fin: `${mois}-${String(dernierJour).padStart(2, '0')}` }
}

/** Charge en parallèle toutes les données du tableau de bord pour un mois. */
async function chargerTableau(mois) {
  const params = { mois }
  const [resume, categories, evolution, budgets, depenses] = await Promise.all([
    api.get('/stats/resume/', { params }),
    api.get('/stats/par-categorie/', { params }),
    api.get('/stats/evolution/', { params }),
    api.get('/stats/budgets/', { params }),
    api.get('/depenses/', { params: bornesDuMois(mois) }), // page 1 = les plus récentes
  ])
  return {
    resume: resume.data,
    categories: categories.data,
    evolution: evolution.data,
    budgets: budgets.data,
    dernieres: depenses.data.results.slice(0, 5),
  }
}

export default function Dashboard() {
  const { user } = useAuth()
  const [mois, setMois] = useState(moisCourant())
  const [resultat, setResultat] = useState({ mois: null, data: null, erreur: null })
  const chargement = resultat.mois !== mois

  useEffect(() => {
    let annule = false
    chargerTableau(mois)
      .then((data) => !annule && setResultat({ mois, data, erreur: null }))
      .catch((err) => !annule && setResultat({ mois, data: null, erreur: lireErreurs(err).general }))
    return () => {
      annule = true
    }
  }, [mois])

  const d = resultat.data
  // Mois des données affichées : pendant le chargement d'un autre mois, les anciennes données
  // restent visibles (atténuées) avec LEUR mois, jamais celui en cours de chargement.
  const moisDonnees = resultat.mois ?? mois

  return (
    <>
      <EnTetePage titre={`Bonjour ${user.username} 👋`} description="Voici où en sont vos dépenses.">
        <SelecteurMois mois={mois} changer={setMois} />
      </EnTetePage>

      <AlerteErreur message={resultat.erreur} />

      {!d ? (
        chargement && <SqueletteTableau />
      ) : (
        // On garde l'affichage précédent (atténué) pendant le chargement d'un autre mois
        <div className={`space-y-6 transition-opacity ${chargement ? 'opacity-60' : ''}`} aria-busy={chargement}>
          {/* ------------------------------ Alertes de budget ------------------------------ */}
          <AlertesBudget
            budgets={d.budgets}
            action={
              <Link to="/budgets" className="shrink-0 self-center text-sm font-semibold underline-offset-2 hover:underline">
                Voir les budgets →
              </Link>
            }
          />

          {/* ------------------------------ Chiffres clés ------------------------------ */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Chiffres clés">
            <CarteStat titre="Total du mois" valeur={formatDH(d.resume.total_mois)} detail={libelleMois(moisDonnees)} />
            <CarteEvolution resume={d.resume} mois={moisDonnees} />
            <CarteStat
              titre="Nombre de dépenses"
              valeur={d.resume.nombre_depenses}
              detail={
                d.resume.nombre_depenses > 0
                  ? `Moyenne : ${formatDH(d.resume.total_mois / d.resume.nombre_depenses)}`
                  : 'Aucune dépense ce mois-ci'
              }
            />
            <CarteBudgetRestant budgets={d.budgets} />
          </section>

          {/* ------------------------------ Graphiques ------------------------------ */}
          <div className="grid gap-6 xl:grid-cols-5">
            <section className="rounded-2xl bg-white p-5 shadow-sm xl:col-span-3">
              <h2 className="font-semibold">Dépenses par catégorie</h2>
              <p className="mb-5 text-sm text-slate-500">{libelleMois(moisDonnees)}</p>
              <GraphiqueCategories categories={d.categories} total={d.resume.total_mois} />
              <TableauAccessible
                legende={`Dépenses par catégorie, ${libelleMois(moisDonnees)}`}
                colonnes={['Catégorie', 'Montant', 'Part']}
                lignes={d.categories.map((c) => [c.nom, formatDH(c.montant), formatPourcentage(c.pourcentage)])}
              />
            </section>

            <section className="rounded-2xl bg-white p-5 shadow-sm xl:col-span-2">
              <h2 className="font-semibold">Évolution sur 6 mois</h2>
              <p className="mb-5 text-sm text-slate-500">
                {libelleMois(decalerMois(moisDonnees, -5))} – {libelleMois(moisDonnees)}
                {moisDonnees === moisCourant() && ' (dernier mois en cours)'}
              </p>
              <GraphiqueEvolution mois={d.evolution} />
              <TableauAccessible
                legende="Total des dépenses par mois"
                colonnes={['Mois', 'Total']}
                lignes={d.evolution.map((m) => [m.libelle, formatDH(m.total)])}
              />
            </section>
          </div>

          {/* ------------------------------ Dernières dépenses ------------------------------ */}
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Dernières dépenses</h2>
              <Link to="/depenses" className="text-sm font-medium text-emerald-600 hover:underline">
                Tout voir →
              </Link>
            </div>
            {d.dernieres.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">
                Aucune dépense en {libelleMois(moisDonnees).toLowerCase()}.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {d.dernieres.map((dep) => (
                  <li key={dep.id} className="flex items-center gap-3 py-3">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white"
                      style={{ backgroundColor: dep.categorie_couleur }}
                      aria-hidden="true"
                    >
                      {dep.categorie_nom[0]?.toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{dep.description || dep.categorie_nom}</p>
                      <p className="text-xs text-slate-500">
                        {dep.categorie_nom} · {formatDate(dep.date)}
                      </p>
                    </div>
                    <p className="whitespace-nowrap text-sm font-semibold tabular-nums">{formatDH(dep.montant)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Cartes particulières
// ---------------------------------------------------------------------------

/** Évolution par rapport au mois précédent. Hausse des dépenses = rouge, baisse = vert. */
function CarteEvolution({ resume, mois }) {
  const precedent = libelleMois(decalerMois(mois, -1)).toLowerCase()
  const pct = resume.evolution_pourcentage

  if (pct === null) {
    return <CarteStat titre="Évolution" valeur="—" detail={`Aucune dépense en ${precedent}`} />
  }

  const hausse = pct > 0
  const baisse = pct < 0
  // Mois en cours : on compare quelques jours à un mois entier, la baisse n'est donc pas
  // significative. Badge neutre + mention explicite, pour ne pas faire croire à une économie.
  const enCours = mois === moisCourant()
  const badge = enCours
    ? { classe: 'bg-slate-100 text-slate-600', icone: '…', texte: 'Mois en cours' }
    : hausse
      ? { classe: 'bg-red-50 text-red-700', icone: '▲', texte: 'En hausse' }
      : baisse
        ? { classe: 'bg-emerald-50 text-emerald-700', icone: '▼', texte: 'En baisse' }
        : { classe: 'bg-slate-100 text-slate-600', icone: '=', texte: 'Stable' }

  return (
    <CarteStat
      titre="Évolution"
      valeur={`${hausse ? '+' : ''}${formatPourcentage(pct)}`}
      detail={
        <span className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge.classe}`}>
            <span aria-hidden="true">{badge.icone}</span> {badge.texte}
          </span>
          vs {precedent} ({formatDH(resume.total_mois_precedent)})
          {enCours && <span className="w-full text-xs text-slate-400">Comparaison partielle : le mois n’est pas terminé.</span>}
        </span>
      }
    />
  )
}

/**
 * Budget restant : celui du budget global s'il existe,
 * sinon la somme des budgets par catégorie.
 */
function CarteBudgetRestant({ budgets }) {
  if (budgets.length === 0) {
    return (
      <CarteStat
        titre="Budget restant"
        valeur="—"
        detail={
          <Link to="/budgets" className="font-medium text-emerald-600 hover:underline">
            Définir un budget →
          </Link>
        }
      />
    )
  }

  const global = budgets.find((b) => b.categorie_id === null)
  const prevu = global ? global.prevu : budgets.reduce((s, b) => s + b.prevu, 0)
  const depense = global ? global.depense : budgets.reduce((s, b) => s + b.depense, 0)
  const restant = prevu - depense
  const pct = (depense / prevu) * 100
  const couleur = pct > 100 ? 'bg-red-500' : pct >= 80 ? 'bg-orange-500' : 'bg-emerald-500'

  return (
    <CarteStat
      titre={global ? 'Budget restant' : 'Budget restant (catégories)'}
      valeur={restant < 0 ? `−${formatDH(-restant)}` : formatDH(restant)}
      detail={restant < 0 ? <span className="font-medium text-red-600">Budget dépassé</span> : `sur ${formatDH(prevu)}`}
    >
      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${formatPourcentage(pct)} du budget utilisé`}
      >
        <div className={`h-full rounded-full ${couleur}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </CarteStat>
  )
}
