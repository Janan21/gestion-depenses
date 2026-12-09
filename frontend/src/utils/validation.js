// Validation des formulaires côté navigateur, avec messages en français.
// Les règles reprennent celles de Django : le serveur revérifie de toute façon.

const REGEX_USERNAME = /^[\w.@+-]+$/ // lettres, chiffres et @ . + - _
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Renvoie un objet { champ: "message" } ; vide si tout est valide. */
export function validerConnexion({ username, password }) {
  const erreurs = {}
  if (!username.trim()) erreurs.username = 'Saisissez votre nom d’utilisateur.'
  if (!password) erreurs.password = 'Saisissez votre mot de passe.'
  return erreurs
}

export function validerInscription({ username, email, password, confirmation }) {
  const erreurs = {}

  if (!username.trim()) {
    erreurs.username = 'Choisissez un nom d’utilisateur.'
  } else if (username.length > 150) {
    erreurs.username = '150 caractères maximum.'
  } else if (!REGEX_USERNAME.test(username)) {
    erreurs.username = 'Lettres, chiffres et @ . + - _ uniquement, sans espace.'
  }

  if (!email.trim()) {
    erreurs.email = 'Saisissez votre adresse email.'
  } else if (!REGEX_EMAIL.test(email.trim())) {
    erreurs.email = 'Adresse email invalide (ex : nom@exemple.com).'
  }

  if (!password) {
    erreurs.password = 'Choisissez un mot de passe.'
  } else if (password.length < 8) {
    erreurs.password = 'Le mot de passe doit contenir au moins 8 caractères.'
  } else if (/^\d+$/.test(password)) {
    erreurs.password = 'Le mot de passe ne peut pas contenir uniquement des chiffres.'
  } else if (username && password.toLowerCase().includes(username.toLowerCase())) {
    erreurs.password = 'Le mot de passe ne doit pas contenir votre nom d’utilisateur.'
  }

  if (!confirmation) {
    erreurs.confirmation = 'Confirmez votre mot de passe.'
  } else if (confirmation !== password) {
    erreurs.confirmation = 'Les mots de passe ne correspondent pas.'
  }

  return erreurs
}

/**
 * Force du mot de passe, de 0 à 4 (1 point par critère) :
 * longueur ≥ 8, minuscules + majuscules, chiffre, caractère spécial.
 */
export function forceMotDePasse(password) {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  return score
}
