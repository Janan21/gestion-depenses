import { useEffect, useState } from 'react'

/**
 * Renvoie la valeur seulement quand elle n'a plus changé pendant `delai` ms.
 * Utile pour la recherche : on n'interroge l'API qu'une fois la frappe terminée.
 */
export function useDebounce(valeur, delai = 400) {
  const [valeurStable, setValeurStable] = useState(valeur)

  useEffect(() => {
    const minuteur = setTimeout(() => setValeurStable(valeur), delai)
    return () => clearTimeout(minuteur) // nouvelle frappe : on relance le compte à rebours
  }, [valeur, delai])

  return valeurStable
}
