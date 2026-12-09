/** Titre et description en haut de chaque page. */
export default function EnTetePage({ titre, description, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold">{titre}</h1>
        {description && <p className="text-sm text-slate-500">{description}</p>}
      </div>
      {children /* boutons d'action éventuels, à droite */}
    </div>
  )
}
