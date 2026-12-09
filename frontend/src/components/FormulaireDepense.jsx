import { useState } from 'react'
import api from '../api/axios'
import { lireErreurs } from '../api/erreurs'
import { aujourdhuiISO } from '../utils/format'
import AlerteErreur from './AlerteErreur'
import BoutonsFormulaire from './BoutonsFormulaire'
import Champ from './Champ'
import Selection from './Selection'

/** Vérifie le formulaire ; renvoie { champ: "message" } (vide si tout est valide). */
function valider({ categorie, montant, date, description }) {
  const erreurs = {}
  if (!categorie) erreurs.categorie = 'Choisissez une catégorie.'

  const nombre = Number(String(montant).replace(',', '.')) // accepte "12,50" comme "12.50"
  if (montant === '') erreurs.montant = 'Saisissez un montant.'
  else if (Number.isNaN(nombre) || nombre <= 0) erreurs.montant = 'Le montant doit être supérieur à 0.'
  else if (nombre >= 100_000_000) erreurs.montant = 'Montant trop élevé.'
  else if (!/^\d+([.,]\d{1,2})?$/.test(montant)) erreurs.montant = '2 chiffres maximum après la virgule.'

  if (!date) erreurs.date = 'Choisissez une date.'
  if (description.length > 255) erreurs.description = '255 caractères maximum.'
  return erreurs
}

/**
 * Formulaire d'ajout (depense = null) ou de modification d'une dépense.
 * enregistre() est appelé après la réponse du serveur.
 */
export default function FormulaireDepense({ depense, categories, enregistre, annuler }) {
  const [form, setForm] = useState({
    categorie: depense?.categorie ?? '',
    montant: depense?.montant ?? '',
    date: depense?.date ?? aujourdhuiISO(),
    description: depense?.description ?? '',
  })
  const [soumis, setSoumis] = useState(false)
  const [erreursServeur, setErreursServeur] = useState({ general: null, champs: {} })
  const [envoi, setEnvoi] = useState(false)

  const erreurs = { ...erreursServeur.champs, ...(soumis ? valider(form) : {}) }

  const modifier = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: value })
    setErreursServeur(({ champs }) => ({ general: null, champs: { ...champs, [name]: undefined } }))
  }

  const soumettre = async (e) => {
    e.preventDefault()
    setSoumis(true)
    if (Object.keys(valider(form)).length > 0) return

    const donnees = {
      ...form,
      categorie: Number(form.categorie),
      montant: form.montant.replace(',', '.'), // accepte "12,50" comme "12.50"
      description: form.description.trim(),
    }
    setEnvoi(true)
    try {
      if (depense) await api.put(`/depenses/${depense.id}/`, donnees)
      else await api.post('/depenses/', donnees)
      enregistre()
    } catch (err) {
      setErreursServeur(lireErreurs(err))
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <form onSubmit={soumettre} noValidate className="space-y-4">
      <AlerteErreur message={erreursServeur.general} />
      <Selection
        id="categorie" name="categorie" label="Catégorie"
        value={form.categorie} onChange={modifier} erreur={erreurs.categorie}
      >
        <option value="">— Choisir —</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nom}
          </option>
        ))}
      </Selection>
      <div className="grid gap-4 sm:grid-cols-2">
        <Champ
          id="montant" name="montant" label="Montant (DH)" inputMode="decimal" placeholder="0,00"
          value={form.montant} onChange={modifier} erreur={erreurs.montant}
        />
        <Champ
          id="date" name="date" type="date" label="Date"
          value={form.date} onChange={modifier} erreur={erreurs.date}
        />
      </div>
      <Champ
        id="description" name="description" label="Description (facultatif)" placeholder="ex : Courses au marché"
        maxLength={255} value={form.description} onChange={modifier} erreur={erreurs.description}
      />
      <BoutonsFormulaire annuler={annuler} envoi={envoi} texte={depense ? 'Enregistrer' : 'Ajouter'} />
    </form>
  )
}
