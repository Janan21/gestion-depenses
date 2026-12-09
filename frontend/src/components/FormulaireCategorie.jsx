import { useState } from 'react'
import api from '../api/axios'
import { lireErreurs } from '../api/erreurs'
import AlerteErreur from './AlerteErreur'
import BoutonsFormulaire from './BoutonsFormulaire'
import Champ from './Champ'

// Couleurs proposées : palette vérifiée pour rester distinguable dans les graphiques,
// y compris pour les daltoniens (les 7 premières = catégories par défaut)
const PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']

/** Formulaire d'ajout (categorie = null) ou de modification d'une catégorie. */
export default function FormulaireCategorie({ categorie, enregistre, annuler }) {
  const [nom, setNom] = useState(categorie?.nom ?? '')
  const [couleur, setCouleur] = useState(categorie?.couleur ?? PALETTE[0])
  const [soumis, setSoumis] = useState(false)
  const [erreursServeur, setErreursServeur] = useState({ general: null, champs: {} })
  const [envoi, setEnvoi] = useState(false)

  const erreurLocale = !nom.trim() ? 'Saisissez un nom.' : nom.length > 100 ? '100 caractères maximum.' : null
  const erreurNom = (soumis && erreurLocale) || erreursServeur.champs.nom

  const soumettre = async (e) => {
    e.preventDefault()
    setSoumis(true)
    if (erreurLocale) return

    setEnvoi(true)
    try {
      const donnees = { nom: nom.trim(), couleur }
      if (categorie) await api.put(`/categories/${categorie.id}/`, donnees)
      else await api.post('/categories/', donnees)
      enregistre()
    } catch (err) {
      setErreursServeur(lireErreurs(err)) // ex : "Vous avez déjà une catégorie avec ce nom."
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <form onSubmit={soumettre} noValidate className="space-y-5">
      <AlerteErreur message={erreursServeur.general} />
      <Champ
        id="nom" label="Nom" placeholder="ex : Restaurants" maxLength={100} autoFocus
        value={nom}
        onChange={(e) => {
          setNom(e.target.value)
          setErreursServeur({ general: null, champs: {} })
        }}
        erreur={erreurNom}
      />

      <fieldset>
        <legend className="mb-2 block text-sm font-medium text-slate-700">Couleur</legend>
        <div className="flex flex-wrap items-center gap-2">
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCouleur(c)}
              className={`h-8 w-8 rounded-full transition ${
                couleur === c ? 'ring-2 ring-slate-900 ring-offset-2' : 'hover:scale-110'
              }`}
              style={{ backgroundColor: c }}
              aria-label={`Couleur ${c}`}
              aria-pressed={couleur === c}
            />
          ))}
          {/* Couleur personnalisée */}
          <label
            className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-slate-400 hover:border-slate-400"
            title="Couleur personnalisée"
          >
            +
            <input
              type="color"
              value={couleur}
              onChange={(e) => setCouleur(e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
              aria-label="Couleur personnalisée"
            />
          </label>
        </div>
        {erreursServeur.champs.couleur && (
          <p className="mt-1.5 text-xs text-red-600">{erreursServeur.champs.couleur}</p>
        )}
      </fieldset>

      {/* Aperçu */}
      <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: couleur }} />
        <span className="text-sm font-medium">{nom.trim() || 'Aperçu'}</span>
      </div>

      <BoutonsFormulaire annuler={annuler} envoi={envoi} texte={categorie ? 'Enregistrer' : 'Ajouter'} />
    </form>
  )
}
