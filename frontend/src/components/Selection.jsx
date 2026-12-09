/** Liste déroulante avec libellé et message d'erreur (même style que <Champ>). */
export default function Selection({ label, erreur, id, children, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <select
        id={id}
        className={`w-full rounded-xl border bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-4 ${
          erreur
            ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
            : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-100'
        }`}
        aria-invalid={Boolean(erreur)}
        {...props}
      >
        {children}
      </select>
      {erreur && <p className="mt-1.5 text-xs text-red-600">{erreur}</p>}
    </div>
  )
}
