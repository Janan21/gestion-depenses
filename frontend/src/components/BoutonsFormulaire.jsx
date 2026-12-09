/** Boutons "Annuler" / "Enregistrer" en bas des formulaires des modales. */
export default function BoutonsFormulaire({ annuler, envoi, texte = 'Enregistrer' }) {
  return (
    <div className="flex justify-end gap-3 pt-2">
      <button
        type="button"
        onClick={annuler}
        className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
      >
        Annuler
      </button>
      <button
        type="submit"
        disabled={envoi}
        className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-70"
      >
        {envoi ? 'Enregistrement…' : texte}
      </button>
    </div>
  )
}
