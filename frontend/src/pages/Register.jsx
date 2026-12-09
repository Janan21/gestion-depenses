import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { lireErreurs } from '../api/erreurs'
import AlerteErreur from '../components/AlerteErreur'
import BoutonEnvoi from '../components/BoutonEnvoi'
import CarteAuth from '../components/CarteAuth'
import Champ from '../components/Champ'
import IndicateurForce from '../components/IndicateurForce'
import { useAuth } from '../context/useAuth'
import { validerInscription } from '../utils/validation'

const AUCUNE_ERREUR = { general: null, champs: {} }

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({ username: '', email: '', password: '', confirmation: '' })
  const [soumis, setSoumis] = useState(false) // validation affichée après le 1er envoi
  const [erreursServeur, setErreursServeur] = useState(AUCUNE_ERREUR)
  const [envoi, setEnvoi] = useState(false)

  // Erreurs du navigateur (recalculées à chaque frappe) + erreurs renvoyées par Django
  const erreursLocales = soumis ? validerInscription(form) : {}
  const erreurs = { ...erreursServeur.champs, ...erreursLocales }

  const modifier = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: value })
    setErreursServeur(({ champs }) => ({ general: null, champs: { ...champs, [name]: undefined } }))
  }

  const soumettre = async (e) => {
    e.preventDefault()
    setSoumis(true)
    const locales = validerInscription(form)
    if (Object.keys(locales).length > 0) {
      document.getElementById(Object.keys(locales)[0])?.focus()
      return
    }

    setEnvoi(true)
    setErreursServeur(AUCUNE_ERREUR)
    try {
      // Inscription + connexion automatique, puis tableau de bord
      await register({ username: form.username.trim(), email: form.email.trim(), password: form.password })
      navigate('/', { replace: true })
    } catch (err) {
      // Erreurs de Django (nom déjà pris, email déjà utilisé, mot de passe trop courant...)
      setErreursServeur(lireErreurs(err))
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <CarteAuth
      titre="Créer un compte"
      sousTitre="Gratuit, et prêt en moins d’une minute."
      pied={
        <>
          Déjà inscrit ?{' '}
          <Link to="/login" className="font-semibold text-emerald-600 hover:text-emerald-700">
            Se connecter
          </Link>
        </>
      }
    >
      <form onSubmit={soumettre} noValidate className="space-y-5">
        <AlerteErreur message={erreursServeur.general} />
        <Champ
          id="username" name="username" label="Nom d’utilisateur" placeholder="ex : sara"
          autoComplete="username" autoFocus
          value={form.username} onChange={modifier} erreur={erreurs.username}
        />
        <Champ
          id="email" name="email" type="email" label="Email" placeholder="nom@exemple.com"
          autoComplete="email"
          value={form.email} onChange={modifier} erreur={erreurs.email}
        />
        <div>
          <Champ
            id="password" name="password" type="password" label="Mot de passe" placeholder="••••••••"
            autoComplete="new-password" aide="8 caractères minimum, pas uniquement des chiffres."
            value={form.password} onChange={modifier} erreur={erreurs.password}
          />
          <IndicateurForce password={form.password} />
        </div>
        <Champ
          id="confirmation" name="confirmation" type="password" label="Confirmer le mot de passe"
          placeholder="••••••••" autoComplete="new-password"
          value={form.confirmation} onChange={modifier} erreur={erreurs.confirmation}
        />
        <BoutonEnvoi envoi={envoi} texte="Créer mon compte" texteEnvoi="Création du compte…" />
      </form>
    </CarteAuth>
  )
}
