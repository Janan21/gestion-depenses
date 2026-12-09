/** Message d'erreur général en haut d'un formulaire. */
export default function AlerteErreur({ message }) {
  if (!message) return null
  return (
    <div role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
      {message}
    </div>
  )
}
