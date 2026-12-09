import { useEffect, useState } from 'react'
import api from '../api/axios'
import { lireErreurs } from '../api/erreurs'
import AlerteErreur from '../components/AlerteErreur'
import EnTetePage from '../components/EnTetePage'
import FormulaireDepense from '../components/FormulaireDepense'
import { IconeCorbeille, IconeCrayon, IconeExport, IconeLoupe, IconePlus } from '../components/Icones'
import Modale from '../components/Modale'
import ModaleConfirmation from '../components/ModaleConfirmation'
import Pagination from '../components/Pagination'
import { SqueletteLignes } from '../components/Squelette'
import { useNotification } from '../context/notificationContexte'
import { useDebounce } from '../hooks/useDebounce'
import { formatDate, formatDH } from '../utils/format'
import { nomDepuisEntete, telechargerFichier } from '../utils/telechargement'

// ---------------------------------------------------------------------------
// Périodes prédéfinies du filtre
// ---------------------------------------------------------------------------
const PERIODES = [
  { valeur: '', label: 'Toutes les dates' },
  { valeur: 'mois', label: 'Ce mois-ci' },
  { valeur: 'mois_dernier', label: 'Le mois dernier' },
  { valeur: '30j', label: '30 derniers jours' },
  { valeur: 'annee', label: 'Cette année' },
  { valeur: 'perso', label: 'Personnalisée…' },
]

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Convertit une période prédéfinie en { date_debut, date_fin }. */
function datesDePeriode(periode) {
  const auj = new Date()
  const a = auj.getFullYear()
  const m = auj.getMonth()
  switch (periode) {
    case 'mois':
      return { date_debut: iso(new Date(a, m, 1)), date_fin: iso(new Date(a, m + 1, 0)) }
    case 'mois_dernier':
      return { date_debut: iso(new Date(a, m - 1, 1)), date_fin: iso(new Date(a, m, 0)) }
    case '30j':
      return { date_debut: iso(new Date(a, m, auj.getDate() - 29)), date_fin: iso(auj) }
    case 'annee':
      return { date_debut: `${a}-01-01`, date_fin: `${a}-12-31` }
    default:
      return { date_debut: '', date_fin: '' }
  }
}

const classeFiltre =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100'

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function Depenses() {
  const notifier = useNotification()

  const [categories, setCategories] = useState([])

  // Filtres
  const [categorie, setCategorie] = useState('')
  const [periode, setPeriode] = useState('')
  const [datesPerso, setDatesPerso] = useState({ date_debut: '', date_fin: '' })
  const [recherche, setRecherche] = useState('')
  const rechercheStable = useDebounce(recherche) // évite une requête à chaque lettre tapée
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0) // +1 = recharger la liste

  // Modales : dépense en cours de modification (null = ajout) / à supprimer
  const [formulaire, setFormulaire] = useState({ ouvert: false, depense: null })
  const [aSupprimer, setASupprimer] = useState(null)

  const dates = periode === 'perso' ? datesPerso : datesDePeriode(periode)
  const datesIncoherentes = dates.date_debut && dates.date_fin && dates.date_fin < dates.date_debut

  // Paramètres de la requête (les filtres vides ne sont pas envoyés)
  const params = Object.fromEntries(
    Object.entries({ page, categorie, search: rechercheStable.trim(), ...dates }).filter(([, v]) => v !== ''),
  )
  const cle = JSON.stringify({ params, version })

  // Résultat de la dernière requête ; "chargement" = la requête en cours n'est pas encore revenue
  const [resultat, setResultat] = useState({ cle: null, data: null, erreur: null })
  const chargement = resultat.cle !== cle

  // Catégories (pour le filtre et le formulaire)
  useEffect(() => {
    api
      .get('/categories/')
      .then(({ data }) => setCategories(data))
      .catch(() => notifier('Impossible de charger les catégories.', 'erreur'))
  }, [notifier])

  // Liste des dépenses : rechargée à chaque changement de filtre, de page ou de version
  useEffect(() => {
    let annule = false
    const { params: p } = JSON.parse(cle)
    api
      .get('/depenses/', { params: p })
      .then(({ data }) => !annule && setResultat({ cle, data, erreur: null }))
      .catch((err) => !annule && setResultat({ cle, data: null, erreur: lireErreurs(err).general }))
    return () => {
      annule = true
    }
  }, [cle])

  const depenses = resultat.data?.results ?? []
  const total = resultat.data?.count ?? 0
  const filtresActifs = Boolean(categorie || periode || recherche)

  // Tout changement de filtre ramène à la page 1
  const avecPage1 = (setter) => (valeur) => {
    setter(valeur)
    setPage(1)
  }

  const reinitialiserFiltres = () => {
    setCategorie('')
    setPeriode('')
    setDatesPerso({ date_debut: '', date_fin: '' })
    setRecherche('')
    setPage(1)
  }

  const apresEnregistrement = () => {
    notifier(formulaire.depense ? 'Dépense modifiée' : 'Dépense ajoutée')
    setFormulaire({ ouvert: false, depense: null })
    setVersion((v) => v + 1)
  }

  // Export CSV des dépenses filtrées (mêmes filtres que la liste, toutes les pages)
  const [exportEnCours, setExportEnCours] = useState(false)
  const exporter = async () => {
    setExportEnCours(true)
    const filtres = { ...params }
    delete filtres.page
    try {
      const reponse = await api.get('/depenses/export/', { params: filtres, responseType: 'blob' })
      const nom = nomDepuisEntete(reponse.headers['content-disposition'], 'depenses.csv')
      telechargerFichier(reponse.data, nom)
      notifier(`Export terminé : ${total} dépense${total > 1 ? 's' : ''} dans ${nom}`)
    } catch {
      notifier('L’export a échoué. Réessayez.', 'erreur')
    } finally {
      setExportEnCours(false)
    }
  }

  const supprimer = async () => {
    await api.delete(`/depenses/${aSupprimer.id}/`)
    notifier('Dépense supprimée')
    // Si c'était la dernière ligne de la page, on revient à la page précédente
    if (depenses.length === 1 && page > 1) setPage(page - 1)
    else setVersion((v) => v + 1)
  }

  return (
    <>
      <EnTetePage titre="Dépenses" description="Ajoutez, modifiez et filtrez vos dépenses.">
        <div className="flex gap-2">
          <button
            onClick={exporter}
            disabled={exportEnCours || total === 0}
            title={filtresActifs ? 'Exporter les dépenses filtrées (CSV)' : 'Exporter toutes les dépenses (CSV)'}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            {exportEnCours ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" aria-hidden="true" />
            ) : (
              <IconeExport className="h-4 w-4" />
            )}
            {exportEnCours ? 'Export…' : 'Exporter'}
          </button>
          <button
            onClick={() => setFormulaire({ ouvert: true, depense: null })}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <IconePlus className="h-4 w-4" />
            Ajouter
          </button>
        </div>
      </EnTetePage>

      {/* ------------------------------ Filtres ------------------------------ */}
      <div className="mb-4 rounded-2xl bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative xl:col-span-2">
            <IconeLoupe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Rechercher dans les descriptions…"
              value={recherche}
              onChange={(e) => avecPage1(setRecherche)(e.target.value)}
              className={`${classeFiltre} pl-9`}
              aria-label="Rechercher"
            />
          </div>
          <select
            value={categorie}
            onChange={(e) => avecPage1(setCategorie)(e.target.value)}
            className={classeFiltre}
            aria-label="Filtrer par catégorie"
          >
            <option value="">Toutes les catégories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
          <select
            value={periode}
            onChange={(e) => avecPage1(setPeriode)(e.target.value)}
            className={classeFiltre}
            aria-label="Filtrer par période"
          >
            {PERIODES.map((p) => (
              <option key={p.valeur} value={p.valeur}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {/* Dates personnalisées */}
        {periode === 'perso' && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              Du
              <input
                type="date"
                value={datesPerso.date_debut}
                onChange={(e) => avecPage1(setDatesPerso)({ ...datesPerso, date_debut: e.target.value })}
                className={`${classeFiltre} w-auto`}
              />
            </label>
            <label className="flex items-center gap-2">
              au
              <input
                type="date"
                value={datesPerso.date_fin}
                onChange={(e) => avecPage1(setDatesPerso)({ ...datesPerso, date_fin: e.target.value })}
                className={`${classeFiltre} w-auto`}
              />
            </label>
            {datesIncoherentes && <p className="text-xs text-red-600">La date de fin est avant la date de début.</p>}
          </div>
        )}

        {filtresActifs && (
          <button onClick={reinitialiserFiltres} className="mt-3 text-sm font-medium text-emerald-600 hover:underline">
            Réinitialiser les filtres
          </button>
        )}
      </div>

      <AlerteErreur message={resultat.erreur} />

      {/* ------------------------------ Liste ------------------------------ */}
      <div
        className={`overflow-hidden rounded-2xl bg-white shadow-sm transition-opacity ${chargement ? 'opacity-60' : ''}`}
        aria-busy={chargement}
      >
        {!resultat.data && chargement ? (
          <SqueletteLignes nb={6} carte={false} />
        ) : depenses.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium text-slate-700">
              {filtresActifs ? 'Aucune dépense ne correspond à ces filtres.' : 'Aucune dépense pour le moment.'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {filtresActifs ? 'Essayez d’élargir la recherche.' : 'Cliquez sur « Ajouter » pour enregistrer la première.'}
            </p>
          </div>
        ) : (
          <>
            {/* Tableau (écrans moyens et grands) */}
            <table className="hidden w-full text-sm md:table">
              <thead className="border-b border-slate-100 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Catégorie</th>
                  <th className="px-5 py-3 font-medium">Description</th>
                  <th className="px-5 py-3 text-right font-medium">Montant</th>
                  <th className="px-5 py-3 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {depenses.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">{formatDate(d.date)}</td>
                    <td className="px-5 py-3">
                      <PastilleCategorie nom={d.categorie_nom} couleur={d.categorie_couleur} />
                    </td>
                    <td className="max-w-xs truncate px-5 py-3 text-slate-600">
                      {d.description || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums">
                      {formatDH(d.montant)}
                    </td>
                    <td className="px-5 py-3">
                      <BoutonsActions
                        modifier={() => setFormulaire({ ouvert: true, depense: d })}
                        supprimer={() => setASupprimer(d)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Cartes (mobile) */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {depenses.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="h-9 w-1 shrink-0 rounded-full" style={{ backgroundColor: d.categorie_couleur }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.description || d.categorie_nom}</p>
                    <p className="text-xs text-slate-500">
                      {d.categorie_nom} · {formatDate(d.date)}
                    </p>
                  </div>
                  <p className="whitespace-nowrap font-semibold tabular-nums">{formatDH(d.montant)}</p>
                  <BoutonsActions
                    modifier={() => setFormulaire({ ouvert: true, depense: d })}
                    supprimer={() => setASupprimer(d)}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <Pagination page={page} total={total} changerPage={setPage} />

      {/* ------------------------------ Modales ------------------------------ */}
      <Modale
        ouverte={formulaire.ouvert}
        fermer={() => setFormulaire({ ouvert: false, depense: null })}
        titre={formulaire.depense ? 'Modifier la dépense' : 'Nouvelle dépense'}
      >
        <FormulaireDepense
          depense={formulaire.depense}
          categories={categories}
          enregistre={apresEnregistrement}
          annuler={() => setFormulaire({ ouvert: false, depense: null })}
        />
      </Modale>

      <ModaleConfirmation
        ouverte={Boolean(aSupprimer)}
        fermer={() => setASupprimer(null)}
        titre="Supprimer la dépense ?"
        message={
          aSupprimer &&
          `La dépense de ${formatDH(aSupprimer.montant)} (${aSupprimer.categorie_nom},${formatDate(aSupprimer.date)}) sera définitivement supprimée.`
        }
        confirmer={supprimer}
      />
    </>
  )
}

// ---------------------------------------------------------------------------
// Petits composants de la page
// ---------------------------------------------------------------------------
function PastilleCategorie({ nom, couleur }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: couleur }} />
      {nom}
    </span>
  )
}

function BoutonsActions({ modifier, supprimer }) {
  return (
    <div className="flex justify-end gap-1">
      <button
        onClick={modifier}
        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        aria-label="Modifier"
        title="Modifier"
      >
        <IconeCrayon className="h-4 w-4" />
      </button>
      <button
        onClick={supprimer}
        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
        aria-label="Supprimer"
        title="Supprimer"
      >
        <IconeCorbeille className="h-4 w-4" />
      </button>
    </div>
  )
}
