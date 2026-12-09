/**
 * Transforme une erreur axios renvoyée par Django REST Framework en messages lisibles.
 * DRF renvoie soit { detail: "..." }, soit { champ: ["message", ...], ... }.
 *
 * Retourne { general: "message global", champs: { username: "...", ... } }
 */
export function lireErreurs(erreur) {
  const data = erreur?.response?.data

  if (!erreur?.response) {
    return { general: 'Impossible de joindre le serveur. Vérifiez que le backend est lancé.', champs: {} }
  }
  if (!data || typeof data !== 'object') {
    return { general: 'Une erreur est survenue. Réessayez.', champs: {} }
  }

  const champs = {}
  let general = data.detail ?? null
  for (const [cle, valeur] of Object.entries(data)) {
    if (cle === 'detail') continue
    const message = Array.isArray(valeur) ? valeur.join(' ') : String(valeur)
    if (cle === 'non_field_errors') general = message
    else champs[cle] = message
  }
  return { general, champs }
}
