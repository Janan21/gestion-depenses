// Indicateur de chargement plein écran
export default function Chargement() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div
        className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600"
        role="status"
        aria-label="Chargement"
      />
    </div>
  )
}
