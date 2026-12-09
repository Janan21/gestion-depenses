/** Infobulle commune aux graphiques (fond sombre, texte clair). */
export default function InfoBulle({ titre, lignes }) {
  return (
    <div className="rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg">
      <p className="font-semibold">{titre}</p>
      {lignes.map((l) => (
        <p key={l} className="text-slate-300">
          {l}
        </p>
      ))}
    </div>
  )
}
