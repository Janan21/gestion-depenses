/**
 * Fait télécharger un fichier reçu de l'API (Blob) sous le nom donné.
 * On passe par un lien temporaire, car le téléchargement nécessite le jeton JWT
 * (un simple lien <a href="..."> n'enverrait pas l'en-tête Authorization).
 */
export function telechargerFichier(blob, nomFichier) {
  const url = URL.createObjectURL(blob)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nomFichier
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  URL.revokeObjectURL(url) // libère la mémoire
}

/** Lit le nom de fichier dans l'en-tête Content-Disposition (ou renvoie le nom par défaut). */
export function nomDepuisEntete(entete, parDefaut) {
  return /filename="([^"]+)"/.exec(entete ?? '')?.[1] ?? parDefaut
}
