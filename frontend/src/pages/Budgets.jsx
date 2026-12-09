import { useEffect, useState } from 'react'
import api from '../api/axios'
import { lireErreurs } from '../api/erreurs'
import AlerteErreur from '../components/AlerteErreur'
import AlertesBudget from '../components/AlertesBudget'
import EnTetePage from '../components/EnTetePage'
import FormulaireBudget from '../components/FormulaireBudget'
import { IconeCorbeille, IconeCrayon, IconePlus } from '../components/Icones'
import Modale from '../components/Modale'
import ModaleConfirmation from '../components/ModaleConfirmation'
import SelecteurMois from '../components/SelecteurMois'
import { SqueletteCartes } from '../components/Squelette'
import { useNotification } from '../context/notificationContexte'
import { formatDH, formatPourcentage, libelleMois, moisCourant } from '../utils/format'

// Couleurs et libellés selon le statut renvoyé par l'API
//   ok : < 80 %   |   attention : 80 à 100 %   |   depasse : > 100 %
const STATUTS = {
  ok: { barre: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700', label: 'Dans le budget' },
  attention: { barre: 'bg-orange-500', badge: 'bg-orange-50 text-orange-700', label: 'Attention' },
  depasse: { barre: 'bg-red-500', badge: 'bg-red-50 text-red-700', label: 'Dépassé' },
}

/** Nom affiché d'un budget : sa catégorie, ou « Budget global ». */
const nomBudget = (b) => (b.categorie_id === null ? 'Budget global' : b.categorie_nom)

export default function Budgets() {
  const notifier = useNotification()

  const [mois, setMois] = useState(moisCourant())
  const [version, setVersion] = useState(0) // +1 = recharger
  const [categories, setCategories] = useState([])

  const cle = `${mois}|${version}`
  const [resultat, setResultat] = useState({ cle: null, data: [], erreur: null })
  const chargement = resultat.cle !== cle

  // Modales : budget en cours de modification (null = ajout) / à supprimer
  const [formulaire, setFormulaire] = useState({ ouvert: false, budget: null })
  const [aSupprimer, setASupprimer] = useState(null)

  useEffect(() => {
    api
      .get('/categories/')
      .then(({ data }) => setCategories(data))
      .catch(() => notifier('Impossible de charger les catégories.', 'erreur'))
  }, [notifier])

  // Suivi des budgets du mois (prévu, dépensé, restant, %, statut)
  useEffect(() => {
    let annule = false
    const [moisDemande] = cle.split('|')
    api
      .get('/stats/budgets/', { params: { mois: moisDemande } })
      .then(({ data }) => !annule && setResultat({ cle, data, erreur: null }))
      .catch((err) => !annule && setResultat({ cle, data: [], erreur: lireErreurs(err).general }))
    return () => {
      annule = true
    }
  }, [cle])

  const budgets = resultat.data
  const budgetGlobal = budgets.find((b) => b.categorie_id === null)
  const budgetsCategories = budgets.filter((b) => b.categorie_id !== null)

  // Catégories proposées dans le formulaire : celles sans budget ce mois-ci
  // (+ la catégorie du budget modifié, pour pouvoir la garder)
  const idsAvecBudget = new Set(budgetsCategories.map((b) => b.categorie_id))
  const categoriesDisponibles = categories.filter(
    (c) => !idsAvecBudget.has(c.id) || c.id === formulaire.budget?.categorie_id,
  )
  const peutAjouter = !budgetGlobal || categories.some((c) => !idsAvecBudget.has(c.id))

  const fermerFormulaire = () => setFormulaire({ ouvert: false, budget: null })
  const recharger = () => setVersion((v) => v + 1)

  const apresEnregistrement = () => {
    notifier(formulaire.budget ? 'Budget modifié' : 'Budget défini')
    fermerFormulaire()
    recharger()
  }

  const supprimer = async () => {
    await api.delete(`/budgets/${aSupprimer.budget_id}/`)
    notifier('Budget supprimé')
    recharger()
  }

  const actions = (b) => ({
    modifier: () => setFormulaire({ ouvert: true, budget: b }),
    supprimer: () => setASupprimer(b),
  })

  return (
    <>
      <EnTetePage titre="Budgets" description="Fixez un budget mensuel et suivez-le.">
        <button
          onClick={() => setFormulaire({ ouvert: true, budget: null })}
          disabled={!peutAjouter || chargement}
          title={peutAjouter ? undefined : 'Toutes les catégories ont déjà un budget ce mois-ci'}
          className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
        >
          <IconePlus className="h-4 w-4" />
          Définir un budget
        </button>
      </EnTetePage>

      {/* ------------------------------ Choix du mois ------------------------------ */}
      <div className="mb-6">
        <SelecteurMois mois={mois} changer={setMois} />
      </div>

      <AlerteErreur message={resultat.erreur} />

      {chargement && budgets.length === 0 ? (
        <SqueletteCartes nb={3} hauteur="h-36" colonnes="md:grid-cols-2 xl:grid-cols-3" />
      ) : budgets.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
          <p className="font-medium text-slate-700">Aucun budget pour {libelleMois(mois).toLowerCase()}.</p>
          <p className="mt-1 text-sm text-slate-500">
            Définissez un budget global ou par catégorie pour suivre vos dépenses.
          </p>
        </div>
      ) : (
        <div className={`space-y-6 transition-opacity ${chargement ? 'opacity-60' : ''}`}>
          {/* ------------------------------ Alertes ------------------------------ */}
          <AlertesBudget budgets={budgets} />

          {/* ------------------------------ Budget global ------------------------------ */}
          {budgetGlobal && <CarteBudget budget={budgetGlobal} principal {...actions(budgetGlobal)} />}

          {/* ------------------------------ Budgets par catégorie ------------------------------ */}
          {budgetsCategories.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Par catégorie</h2>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {budgetsCategories.map((b) => (
                  <CarteBudget key={b.budget_id} budget={b} {...actions(b)} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ------------------------------ Modales ------------------------------ */}
      <Modale
        ouverte={formulaire.ouvert}
        fermer={fermerFormulaire}
        titre={formulaire.budget ? 'Modifier le budget' : 'Définir un budget'}
      >
        <FormulaireBudget
          budget={formulaire.budget}
          mois={mois}
          globalExiste={Boolean(budgetGlobal)}
          categoriesDisponibles={categoriesDisponibles}
          enregistre={apresEnregistrement}
          annuler={fermerFormulaire}
        />
      </Modale>

      <ModaleConfirmation
        ouverte={Boolean(aSupprimer)}
        fermer={() => setASupprimer(null)}
        titre="Supprimer le budget ?"
        message={
          aSupprimer &&
          `Le budget « ${nomBudget(aSupprimer)} » de ${libelleMois(mois).toLowerCase()} (${formatDH(aSupprimer.prevu)}) sera supprimé. Vos dépenses ne sont pas modifiées.`
        }
        confirmer={supprimer}
      />
    </>
  )
}

// ---------------------------------------------------------------------------
// Composants de la page
// ---------------------------------------------------------------------------

/** Carte d'un budget : montants, barre de progression colorée et statut. */
function CarteBudget({ budget: b, principal = false, modifier, supprimer }) {
  const statut = STATUTS[b.statut]
  const largeur = Math.min(b.pourcentage, 100) // la barre s'arrête à 100 %

  return (
    <article className={`rounded-2xl bg-white shadow-sm ${principal ? 'p-6' : 'p-5'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: b.couleur ?? '#0f172a' }}
            aria-hidden="true"
          />
          <h3 className={`truncate font-semibold ${principal ? 'text-lg' : ''}`}>
            {principal ? 'Budget global du mois' : b.categorie_nom}
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className={`mr-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statut.badge}`}>
            {statut.label}
          </span>
          <button
            onClick={modifier}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Modifier le budget"
            title="Modifier"
          >
            <IconeCrayon className="h-4 w-4" />
          </button>
          <button
            onClick={supprimer}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
            aria-label="Supprimer le budget"
            title="Supprimer"
          >
            <IconeCorbeille className="h-4 w-4" />
          </button>
        </div>
      </div>

      <p className={`mt-4 tabular-nums ${principal ? 'text-2xl' : 'text-xl'}`}>
        <span className="font-semibold">{formatDH(b.depense)}</span>
        <span className="text-sm text-slate-400"> / {formatDH(b.prevu)}</span>
      </p>

      {/* Barre de progression */}
      <div
        className={`mt-3 overflow-hidden rounded-full bg-slate-100 ${principal ? 'h-3' : 'h-2'}`}
        role="progressbar"
        aria-valuenow={Math.round(b.pourcentage)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${nomBudget(b)} : ${formatPourcentage(b.pourcentage)} du budget utilisé`}
      >
        <div className={`h-full rounded-full transition-all duration-500 ${statut.barre}`} style={{ width: `${largeur}%` }} />
      </div>

      <div className="mt-2 flex justify-between text-sm">
        <span className={b.restant < 0 ? 'font-medium text-red-600' : 'text-slate-500'}>
          {b.restant < 0 ? `Dépassement : ${formatDH(-b.restant)}` : `Reste : ${formatDH(b.restant)}`}
        </span>
        <span className="font-medium tabular-nums text-slate-700">{formatPourcentage(b.pourcentage)}</span>
      </div>
    </article>
  )
}
