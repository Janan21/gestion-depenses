import { useEffect, useState } from 'react'
import api from '../api/axios'
import { lireErreurs } from '../api/erreurs'
import AlerteErreur from '../components/AlerteErreur'
import EnTetePage from '../components/EnTetePage'
import FormulaireCategorie from '../components/FormulaireCategorie'
import { IconeCorbeille, IconeCrayon, IconePlus } from '../components/Icones'
import Modale from '../components/Modale'
import ModaleConfirmation from '../components/ModaleConfirmation'
import { SqueletteCartes } from '../components/Squelette'
import { useNotification } from '../context/notificationContexte'

export default function Categories() {
  const notifier = useNotification()

  const [version, setVersion] = useState(0) // +1 = recharger la liste
  const [resultat, setResultat] = useState({ version: null, data: [], erreur: null })
  const chargement = resultat.version !== version

  // Modales : catégorie en cours de modification (null = ajout) / à supprimer
  const [formulaire, setFormulaire] = useState({ ouvert: false, categorie: null })
  const [aSupprimer, setASupprimer] = useState(null)

  useEffect(() => {
    let annule = false
    api
      .get('/categories/')
      .then(({ data }) => !annule && setResultat({ version, data, erreur: null }))
      .catch((err) => !annule && setResultat({ version, data: [], erreur: lireErreurs(err).general }))
    return () => {
      annule = true
    }
  }, [version])

  const categories = resultat.data
  const recharger = () => setVersion((v) => v + 1)

  const fermerFormulaire = () => setFormulaire({ ouvert: false, categorie: null })

  const apresEnregistrement = () => {
    notifier(formulaire.categorie ? 'Catégorie modifiée' : 'Catégorie ajoutée')
    fermerFormulaire()
    recharger()
  }

  const supprimer = async () => {
    await api.delete(`/categories/${aSupprimer.id}/`)
    notifier('Catégorie supprimée')
    recharger()
  }

  return (
    <>
      <EnTetePage titre="Catégories" description="Organisez vos dépenses par catégorie.">
        <button
          onClick={() => setFormulaire({ ouvert: true, categorie: null })}
          className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
        >
          <IconePlus className="h-4 w-4" />
          Ajouter
        </button>
      </EnTetePage>

      <AlerteErreur message={resultat.erreur} />

      {chargement && categories.length === 0 ? (
        <SqueletteCartes nb={7} hauteur="h-20" />
      ) : categories.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
          <p className="font-medium text-slate-700">Aucune catégorie.</p>
          <p className="mt-1 text-sm text-slate-500">Créez-en une pour classer vos dépenses.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((c) => {
            const utilisee = c.nb_depenses > 0
            return (
              <li
                key={c.id}
                className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-transparent transition hover:ring-slate-200"
              >
                {/* Pastille de couleur avec l'initiale */}
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-semibold text-white"
                  style={{ backgroundColor: c.couleur }}
                  aria-hidden="true"
                >
                  {c.nom[0]?.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{c.nom}</p>
                  <p className="text-xs text-slate-500">
                    {c.nb_depenses === 0
                      ? 'Aucune dépense'
                      : `${c.nb_depenses} dépense${c.nb_depenses > 1 ? 's' : ''}`}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => setFormulaire({ ouvert: true, categorie: c })}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label={`Modifier ${c.nom}`}
                    title="Modifier"
                  >
                    <IconeCrayon className="h-4 w-4" />
                  </button>
                  {/* Le title est sur le <span> : un bouton désactivé n'affiche pas toujours son infobulle */}
                  <span
                    title={
                      utilisee
                        ? 'Impossible : des dépenses utilisent cette catégorie. Déplacez-les ou supprimez-les d’abord.'
                        : 'Supprimer'
                    }
                  >
                    <button
                      onClick={() => setASupprimer(c)}
                      disabled={utilisee}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:pointer-events-none disabled:opacity-30"
                      aria-label={utilisee ? `${c.nom} : suppression impossible, catégorie utilisée` : `Supprimer ${c.nom}`}
                    >
                      <IconeCorbeille className="h-4 w-4" />
                    </button>
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Modale
        ouverte={formulaire.ouvert}
        fermer={fermerFormulaire}
        titre={formulaire.categorie ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
      >
        <FormulaireCategorie
          categorie={formulaire.categorie}
          enregistre={apresEnregistrement}
          annuler={fermerFormulaire}
        />
      </Modale>

      <ModaleConfirmation
        ouverte={Boolean(aSupprimer)}
        fermer={() => setASupprimer(null)}
        titre="Supprimer la catégorie ?"
        message={
          aSupprimer &&
          `La catégorie « ${aSupprimer.nom} » sera supprimée, ainsi que les budgets qui lui sont associés.`
        }
        confirmer={supprimer}
      />
    </>
  )
}
