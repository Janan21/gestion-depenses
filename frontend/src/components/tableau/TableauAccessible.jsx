/**
 * Tableau invisible à l'écran mais lu par les lecteurs d'écran :
 * il donne les mêmes valeurs que le graphique qu'il accompagne.
 */
export default function TableauAccessible({ legende, colonnes, lignes }) {
  return (
    <table className="sr-only">
      <caption>{legende}</caption>
      <thead>
        <tr>
          {colonnes.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lignes.map((ligne) => (
          <tr key={ligne[0]}>
            {ligne.map((cellule, i) => (
              <td key={i}>{cellule}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
