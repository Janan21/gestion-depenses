/** Bouton principal d'un formulaire, avec indicateur de chargement. */
export default function BoutonEnvoi({ envoi, texte, texteEnvoi }) {
  return (
    <button
      type="submit"
      disabled={envoi}
      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white
        shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200
        disabled:cursor-not-allowed disabled:opacity-70"
    >
      {envoi && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
      )}
      {envoi ? texteEnvoi : texte}
    </button>
  )
}
