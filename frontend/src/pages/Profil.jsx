import { useState } from 'react'
import api from '../api/axios'
import { lireErreurs } from '../api/erreurs'
import AlerteErreur from '../components/AlerteErreur'
import Champ from '../components/Champ'
import EnTetePage from '../components/EnTetePage'
import IndicateurForce from '../components/IndicateurForce'
import { useNotification } from '../context/notificationContexte'
import { useAuth } from '../context/useAuth'

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const AUCUNE_ERREUR = { general: null, champs: {} }

/** Carte blanche avec titre, utilisée pour chaque section du profil. */
function Section({ titre, description, children }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="font-semibold">{titre}</h2>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

function BoutonEnregistrer({ envoi, desactive, texte = 'Enregistrer' }) {
  return (
    <button
      type="submit"
      disabled={envoi || desactive}
      className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
    >
      {envoi && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />}
      {envoi ? 'Enregistrement…' : texte}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Modifier l'email
// ---------------------------------------------------------------------------
function FormulaireEmail() {
  const { user, majUtilisateur } = useAuth()
  const notifier = useNotification()
  const [email, setEmail] = useState(user.email)
  const [soumis, setSoumis] = useState(false)
  const [erreurs, setErreurs] = useState(AUCUNE_ERREUR)
  const [envoi, setEnvoi] = useState(false)

  const erreurLocale = !email.trim()
    ? 'Saisissez votre adresse email.'
    : !REGEX_EMAIL.test(email.trim())
      ? 'Adresse email invalide (ex : nom@exemple.com).'
      : null
  const inchange = email.trim().toLowerCase() === user.email.toLowerCase()

  const soumettre = async (e) => {
    e.preventDefault()
    setSoumis(true)
    if (erreurLocale || inchange) return
    setEnvoi(true)
    setErreurs(AUCUNE_ERREUR)
    try {
      const { data } = await api.patch('/auth/me/', { email: email.trim() })
      majUtilisateur(data) // met à jour l'utilisateur partout dans l'application
      setEmail(data.email)
      setSoumis(false)
      notifier('Adresse email mise à jour')
    } catch (err) {
      setErreurs(lireErreurs(err)) // ex : "Un compte existe déjà avec cet email."
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <form onSubmit={soumettre} noValidate className="space-y-4">
      <AlerteErreur message={erreurs.general} />
      <Champ
        id="email" type="email" label="Adresse email" autoComplete="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value)
          setErreurs(AUCUNE_ERREUR)
        }}
        erreur={(soumis && erreurLocale) || erreurs.champs.email}
      />
      <BoutonEnregistrer envoi={envoi} desactive={inchange} />
    </form>
  )
}

// ---------------------------------------------------------------------------
// Changer le mot de passe
// ---------------------------------------------------------------------------
const FORM_VIDE = { ancien: '', nouveau: '', confirmation: '' }

function validerMotDePasse({ ancien, nouveau, confirmation }, username) {
  const erreurs = {}
  if (!ancien) erreurs.ancien = 'Saisissez votre mot de passe actuel.'
  if (!nouveau) erreurs.nouveau = 'Choisissez un nouveau mot de passe.'
  else if (nouveau.length < 8) erreurs.nouveau = 'Le mot de passe doit contenir au moins 8 caractères.'
  else if (/^\d+$/.test(nouveau)) erreurs.nouveau = 'Le mot de passe ne peut pas contenir uniquement des chiffres.'
  else if (nouveau.toLowerCase().includes(username.toLowerCase()))
    erreurs.nouveau = 'Le mot de passe ne doit pas contenir votre nom d’utilisateur.'
  else if (nouveau === ancien) erreurs.nouveau = 'Le nouveau mot de passe doit être différent de l’actuel.'
  if (!confirmation) erreurs.confirmation = 'Confirmez le nouveau mot de passe.'
  else if (confirmation !== nouveau) erreurs.confirmation = 'Les mots de passe ne correspondent pas.'
  return erreurs
}

function FormulaireMotDePasse() {
  const { user } = useAuth()
  const notifier = useNotification()
  const [form, setForm] = useState(FORM_VIDE)
  const [soumis, setSoumis] = useState(false)
  const [erreursServeur, setErreursServeur] = useState(AUCUNE_ERREUR)
  const [envoi, setEnvoi] = useState(false)

  // Les noms des champs du serveur sont traduits vers ceux du formulaire
  const erreurs = {
    ancien: erreursServeur.champs.ancien_mot_de_passe,
    nouveau: erreursServeur.champs.nouveau_mot_de_passe,
    ...(soumis ? validerMotDePasse(form, user.username) : {}),
  }

  const modifier = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErreursServeur(AUCUNE_ERREUR)
  }

  const soumettre = async (e) => {
    e.preventDefault()
    setSoumis(true)
    const locales = validerMotDePasse(form, user.username)
    if (Object.keys(locales).length > 0) {
      document.getElementById(`mdp-${Object.keys(locales)[0]}`)?.focus()
      return
    }
    setEnvoi(true)
    try {
      await api.post('/auth/change-password/', {
        ancien_mot_de_passe: form.ancien,
        nouveau_mot_de_passe: form.nouveau,
      })
      setForm(FORM_VIDE)
      setSoumis(false)
      notifier('Mot de passe modifié')
    } catch (err) {
      setErreursServeur(lireErreurs(err))
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <form onSubmit={soumettre} noValidate className="space-y-4">
      <AlerteErreur message={erreursServeur.general} />
      <Champ
        id="mdp-ancien" name="ancien" type="password" label="Mot de passe actuel" autoComplete="current-password"
        value={form.ancien} onChange={modifier} erreur={erreurs.ancien}
      />
      <div>
        <Champ
          id="mdp-nouveau" name="nouveau" type="password" label="Nouveau mot de passe" autoComplete="new-password"
          aide="8 caractères minimum, pas uniquement des chiffres."
          value={form.nouveau} onChange={modifier} erreur={erreurs.nouveau}
        />
        <IndicateurForce password={form.nouveau} />
      </div>
      <Champ
        id="mdp-confirmation" name="confirmation" type="password" label="Confirmer le nouveau mot de passe"
        autoComplete="new-password" value={form.confirmation} onChange={modifier} erreur={erreurs.confirmation}
      />
      <BoutonEnregistrer envoi={envoi} texte="Changer le mot de passe" />
    </form>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function Profil() {
  const { user, logout } = useAuth()

  const inscription = new Date(user.date_joined).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <>
      <EnTetePage titre="Profil" description="Gérez les informations de votre compte." />
      <div className="grid max-w-5xl gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Section titre="Mon compte">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl font-semibold text-emerald-700">
                {user.username[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold">{user.username}</p>
                <p className="truncate text-sm text-slate-500">{user.email}</p>
              </div>
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between border-t border-slate-100 pt-3">
                <dt className="text-slate-500">Membre depuis</dt>
                <dd className="font-medium">{inscription}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3">
                <dt className="text-slate-500">Monnaie</dt>
                <dd className="font-medium">Dirham marocain (DH)</dd>
              </div>
            </dl>
            <button
              onClick={() => logout()}
              className="mt-5 rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              Se déconnecter
            </button>
          </Section>

          <Section titre="Adresse email" description="Utilisée pour identifier votre compte.">
            <FormulaireEmail />
          </Section>
        </div>

        <Section titre="Mot de passe" description="Choisissez un mot de passe que vous n’utilisez nulle part ailleurs.">
          <FormulaireMotDePasse />
        </Section>
      </div>
    </>
  )
}
