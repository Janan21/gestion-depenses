import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { lireErreurs } from '../api/erreurs'
import AlerteErreur from '../components/AlerteErreur'
import BoutonEnvoi from '../components/BoutonEnvoi'
import CarteAuth from '../components/CarteAuth'
import Champ from '../components/Champ'
import { useAuth } from '../context/useAuth'
import { validerConnexion } from '../utils/validation'

const AUCUNE_ERREUR = { general: null, champs: {} }

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({ username: '', password: '' })
  const [soumis, setSoumis] = useState(false) // validation affichée après le 1er envoi
  const [erreursServeur, setErreursServeur] = useState(AUCUNE_ERREUR)
  const [envoi, setEnvoi] = useState(false)

  // Erreurs du navigateur (recalculées à chaque frappe) + erreurs renvoyées par le serveur
  const erreursLocales = soumis ? validerConnexion(form) : {}
  const erreurs = { ...erreursServeur.champs, ...erreursLocales }

  const modifier = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: value })
    // L'erreur serveur de ce champ disparaît dès qu'on le modifie
    setErreursServeur(({ champs }) => ({ general: null, champs: { ...champs, [name]: undefined } }))
  }

  const soumettre = async (e) => {
    e.preventDefault()
    setSoumis(true)
    const locales = validerConnexion(form)
    if (Object.keys(locales).length > 0) {
      document.getElementById(Object.keys(locales)[0])?.focus() // place le curseur sur le 1er champ invalide
      return
    }

    setEnvoi(true)
    setErreursServeur(AUCUNE_ERREUR)
    try {
      await login(form.username.trim(), form.password)
      // Vers le tableau de bord (ou la page demandée avant la connexion)
      navigate(location.state?.depuis ?? '/', { replace: true })
    } catch (err) {
      if (err.response?.status === 401) {
        setErreursServeur({ general: 'Nom d’utilisateur ou mot de passe incorrect.', champs: {} })
      } else {
        setErreursServeur(lireErreurs(err))
      }
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <CarteAuth
      titre="Bon retour 👋"
      sousTitre="Connectez-vous pour suivre vos dépenses."
      pied={
        <>
          Pas encore de compte ?{' '}
          <Link to="/register" className="font-semibold text-emerald-600 hover:text-emerald-700">
            Créer un compte
          </Link>
        </>
      }
    >
      {/* noValidate : on remplace les bulles du navigateur par nos messages en français */}
      <form onSubmit={soumettre} noValidate className="space-y-5">
        <AlerteErreur message={erreursServeur.general} />
        <Champ
          id="username" name="username" label="Nom d’utilisateur" placeholder="ex : sara"
          autoComplete="username" autoFocus
          value={form.username} onChange={modifier} erreur={erreurs.username}
        />
        <Champ
          id="password" name="password" type="password" label="Mot de passe" placeholder="••••••••"
          autoComplete="current-password"
          value={form.password} onChange={modifier} erreur={erreurs.password}
        />
        <BoutonEnvoi envoi={envoi} texte="Se connecter" texteEnvoi="Connexion…" />
      </form>
    </CarteAuth>
  )
}
