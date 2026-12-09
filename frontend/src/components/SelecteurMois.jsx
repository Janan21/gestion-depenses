import { decalerMois, libelleMois, moisCourant } from '../utils/format'

/** Choix du mois : ← Décembre 2026 →, avec retour rapide au mois en cours. */
export default function SelecteurMois({ mois, changer }) {
  const classeFleche = 'px-3 py-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800'
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center rounded-xl bg-white shadow-sm">
        <button onClick={() => changer(decalerMois(mois, -1))} className={`${classeFleche} rounded-l-xl`} aria-label="Mois précédent">
          ←
        </button>
        <span className="min-w-40 px-2 text-center font-semibold" aria-live="polite">
          {libelleMois(mois)}
        </span>
        <button onClick={() => changer(decalerMois(mois, 1))} className={`${classeFleche} rounded-r-xl`} aria-label="Mois suivant">
          →
        </button>
      </div>
      {mois !== moisCourant() && (
        <button onClick={() => changer(moisCourant())} className="text-sm font-medium text-emerald-600 hover:underline">
          Revenir au mois en cours
        </button>
      )}
    </div>
  )
}
