import { useState } from 'react'
import { IconeOeil, IconeOeilBarre } from './Icones'

/**
 * Champ de formulaire avec libellé, message d'erreur et texte d'aide.
 * Pour type="password", un bouton permet d'afficher / masquer le mot de passe.
 */
export default function Champ({ label, erreur, aide, id, type = 'text', ...props }) {
  const [visible, setVisible] = useState(false)
  const estMotDePasse = type === 'password'

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={estMotDePasse && visible ? 'text' : type}
          className={`w-full rounded-xl border bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition
            placeholder:text-slate-400 focus:ring-4 ${estMotDePasse ? 'pr-11' : ''} ${
            erreur
              ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
              : 'border-slate-200 focus:border-emerald-500 focus:ring-emerald-100'
          }`}
          aria-invalid={Boolean(erreur)}
          aria-describedby={erreur ? `${id}-erreur` : aide ? `${id}-aide` : undefined}
          {...props}
        />
        {estMotDePasse && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
            aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            {visible ? <IconeOeilBarre className="h-4.5 w-4.5" /> : <IconeOeil className="h-4.5 w-4.5" />}
          </button>
        )}
      </div>
      {erreur ? (
        <p id={`${id}-erreur`} className="mt-1.5 text-xs text-red-600">
          {erreur}
        </p>
      ) : (
        aide && (
          <p id={`${id}-aide`} className="mt-1.5 text-xs text-slate-500">
            {aide}
          </p>
        )
      )}
    </div>
  )
}
