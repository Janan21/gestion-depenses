// Formatage des montants et des dates en français.

const formatMontant = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 1234.5 ou "1234.50" -> "1 234,50 DH" */
export function formatDH(montant) {
  return `${formatMontant.format(Number(montant) || 0)} DH`
}

const formatPct = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/** 114.3 -> "114,3 %" */
export function formatPourcentage(valeur) {
  return `${formatPct.format(Number(valeur) || 0)} %`
}

/** "2026-12-09" -> "9 déc. 2026" */
export function formatDate(dateISO) {
  // On ajoute l'heure pour éviter un décalage d'un jour selon le fuseau horaire
  return new Date(`${dateISO}T00:00:00`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** Mois en cours au format AAAA-MM */
export function moisCourant() {
  return aujourdhuiISO().slice(0, 7)
}

/** Décale un mois AAAA-MM de n mois : ("2026-01", -1) -> "2025-12" */
export function decalerMois(mois, n) {
  const [annee, m] = mois.split('-').map(Number)
  const d = new Date(annee, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** "2026-12" -> "Décembre 2026" */
export function libelleMois(mois) {
  const texte = new Date(`${mois}-01T00:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return texte.charAt(0).toUpperCase() + texte.slice(1)
}

/** Date du jour au format AAAA-MM-JJ (pour les champs <input type="date">) */
export function aujourdhuiISO() {
  const d = new Date()
  const mois = String(d.getMonth() + 1).padStart(2, '0')
  const jour = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mois}-${jour}`
}
