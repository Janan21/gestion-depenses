/**
 * Carte de chiffre clé du tableau de bord.
 * Les chiffres utilisent des largeurs proportionnelles (pas de tabular-nums) : plus lisible en grand.
 */
export default function CarteStat({ titre, valeur, detail, children }) {
  return (
    <article className="flex flex-col rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="text-sm font-medium text-slate-500">{titre}</h2>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{valeur}</p>
      {detail && <div className="mt-2 text-sm text-slate-500">{detail}</div>}
      {children}
    </article>
  )
}
