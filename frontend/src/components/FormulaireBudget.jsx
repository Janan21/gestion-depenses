import { useState } from 'react'
import api from '../api/axios'
import { lireErreurs } from '../api/erreurs'
import { libelleMois } from '../utils/format'
import AlerteErreur from './AlerteErreur'
import BoutonsFormulaire from './BoutonsFormulaire'
import Champ from './Champ'
import Selection from './Selection'

function valider({ type, categorie, montant }) {
  const erreurs = {}
  if (type === 'categorie' && !categorie) erreurs.categorie = 'Choisissez une catégorie.'
  const nombre = Number(String(montant).replace(',', '.'))
  if (montant === '') erreurs.montant = 'Saisissez un montant.'
  else if (Number.isNaN(nombre) || nombre <= 0) erreurs.montant = 'Le montant doit être supérieur à 0.'
  else if (nombre >= 100_000_000) erreurs.montant = 'Montant trop élevé.'
  else if (!/^\d+([.,]\d{1,2})?$/.test(montant)) erreurs.montant = '2 chiffres maximum après la virgule.'
  return erreurs
}

/**
 * Ajout (budget = null) ou modification d'un budget pour le mois choisi.
 * - globalExiste : un budget global existe déjà ce mois-ci (option désactivée à l'ajout)
 * - categoriesDisponibles : catégories qui n'ont pas encore de budget ce mois-ci
 */
export default function FormulaireBudget({ budget, mois, globalExiste, categoriesDisponibles, enregistre, annuler }) {
  const [form, setForm] = useState({
    type: budget ? (budget.categorie_id ? 'categorie' : 'global') : globalExiste ? 'categorie' : 'global',
    categorie: budget?.categorie_id ?? '',
    montant: budget ? String(budget.prevu) : '',
  })
  const [soumis, setSoumis] = useState(false)
  const [erreursServeur, setErreursServeur] = useState({ general: null, champs: {} })
  const [envoi, setEnvoi] = useState(false)

  const erreurs = { ...erreursServeur.champs, ...(soumis ? valider(form) : {}) }

  const modifier = (champ, valeur) => {
    setForm({ ...form, [champ]: valeur })
    setErreursServeur({ general: null, champs: {} })
  }

  const soumettre = async (e) => {
    e.preventDefault()
    setSoumis(true)
    if (Object.keys(valider(form)).length > 0) return

    const donnees = {
      categorie: form.type === 'global' ? null : Number(form.categorie),
      montant: String(form.montant).replace(',', '.'),
      mois: `${mois}-01`,
    }
    setEnvoi(true)
    try {
      if (budget) await api.put(`/budgets/${budget.budget_id}/`, donnees)
      else await api.post('/budgets/', donnees)
      enregistre()
    } catch (err) {
      setErreursServeur(lireErreurs(err)) // ex : "Un budget existe déjà pour ce mois et cette catégorie."
    } finally {
      setEnvoi(false)
    }
  }

  // Options du type de budget (cartes cliquables)
  const types = [
    {
      valeur: 'global',
      titre: 'Budget global',
      texte: 'Toutes les dépenses du mois',
      desactive: !budget && globalExiste,
    },
    {
      valeur: 'categorie',
      titre: 'Par catégorie',
      texte: 'Une seule catégorie',
      desactive: !budget && categoriesDisponibles.length === 0,
    },
  ]

  return (
    <form onSubmit={soumettre} noValidate className="space-y-5">
      <p className="text-sm text-slate-500">
        Mois : <span className="font-medium text-slate-700">{libelleMois(mois)}</span>
      </p>
      <AlerteErreur message={erreursServeur.general} />

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">Type de budget</legend>
        <div className="grid grid-cols-2 gap-3">
          {types.map((t) => (
            <label
              key={t.valeur}
              className={`cursor-pointer rounded-xl border-2 p-3 transition ${
                form.type === t.valeur ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'
              } ${t.desactive ? 'pointer-events-none opacity-40' : ''}`}
            >
              <input
                type="radio"
                name="type"
                value={t.valeur}
                checked={form.type === t.valeur}
                disabled={t.desactive}
                onChange={() => modifier('type', t.valeur)}
                className="sr-only"
              />
              <span className="block text-sm font-semibold">{t.titre}</span>
              <span className="block text-xs text-slate-500">
                {t.desactive && t.valeur === 'global' ? 'Déjà défini ce mois-ci' : t.texte}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {form.type === 'categorie' && (
        <Selection
          id="categorie" label="Catégorie" value={form.categorie}
          onChange={(e) => modifier('categorie', e.target.value)} erreur={erreurs.categorie}
        >
          <option value="">— Choisir —</option>
          {categoriesDisponibles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </Selection>
      )}

      <Champ
        id="montant" label="Montant prévu (DH)" inputMode="decimal" placeholder="ex : 2000"
        value={form.montant} onChange={(e) => modifier('montant', e.target.value)} erreur={erreurs.montant}
      />

      <BoutonsFormulaire annuler={annuler} envoi={envoi} texte={budget ? 'Enregistrer' : 'Définir le budget'} />
    </form>
  )
}
