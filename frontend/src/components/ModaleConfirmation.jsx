import { useState } from 'react'
import { lireErreurs } from '../api/erreurs'
import AlerteErreur from './AlerteErreur'
import Modale from './Modale'

/**
 * Demande de confirmation avant une action irréversible (suppression).
 * confirmer : fonction async ; en cas d'erreur serveur, le message s'affiche dans la modale.
 */
export default function ModaleConfirmation({ ouverte, fermer, titre, message, confirmer, texteBouton = 'Supprimer' }) {
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)

  const fermerEtReinitialiser = () => {
    setErreur(null)
    fermer()
  }

  const valider = async () => {
    setEnvoi(true)
    setErreur(null)
    try {
      await confirmer()
      fermer()
    } catch (err) {
      const { general, champs } = lireErreurs(err)
      setErreur(general ?? Object.values(champs)[0])
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <Modale ouverte={ouverte} fermer={fermerEtReinitialiser} titre={titre}>
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-4">
        <AlerteErreur message={erreur} />
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button
          onClick={fermerEtReinitialiser}
          className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          Annuler
        </button>
        <button
          onClick={valider}
          disabled={envoi}
          className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-70"
        >
          {envoi ? 'Suppression…' : texteBouton}
        </button>
      </div>
    </Modale>
  )
}
