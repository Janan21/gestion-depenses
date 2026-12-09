/** Pagination : "1–10 sur 42" + boutons Précédent / Suivant. */
export default function Pagination({ page, total, parPage = 10, changerPage }) {
  const nbPages = Math.max(1, Math.ceil(total / parPage))
  if (total === 0) return null

  const debut = (page - 1) * parPage + 1
  const fin = Math.min(page * parPage, total)
  const classeBouton =
    'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-4 text-sm text-slate-500">
      <p>
        <span className="font-medium text-slate-700">{debut}–{fin}</span> sur {total} dépense{total > 1 ? 's' : ''}
      </p>
      <div className="flex items-center gap-2">
        <button className={classeBouton} disabled={page <= 1} onClick={() => changerPage(page - 1)}>
          ← Précédent
        </button>
        <span className="px-2">
          Page {page} / {nbPages}
        </span>
        <button className={classeBouton} disabled={page >= nbPages} onClick={() => changerPage(page + 1)}>
          Suivant →
        </button>
      </div>
    </div>
  )
}
