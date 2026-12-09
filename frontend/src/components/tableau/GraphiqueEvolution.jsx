import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDH } from '../../utils/format'
import InfoBulle from './InfoBulle'

const COULEUR = '#257de0' // une seule série : une seule couleur
const GRILLE = '#e2e8f0' // grille et axes discrets
const TEXTE_AXE = '#64748b'

// Axe vertical compact : 1 500 -> "1,5 k"
const formatAxe = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })

function InfoBulleMois({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return <InfoBulle titre={p.libelle} lignes={[formatDH(p.total)]} />
}

/** Total des dépenses par mois sur 6 mois (courbe + zone légère). */
export default function GraphiqueEvolution({ mois }) {
  return (
    // Hauteur fixe qui inclut l'axe des mois (pas de barre de défilement dans la carte)
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={mois} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="degradeEvolution" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COULEUR} stopOpacity={0.18} />
              <stop offset="100%" stopColor={COULEUR} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRILLE} />
          <XAxis
            dataKey="libelle"
            tickLine={false}
            axisLine={{ stroke: GRILLE }}
            tick={{ fill: TEXTE_AXE, fontSize: 12 }}
            tickMargin={8}
          />
          <YAxis
            tickFormatter={(v) => formatAxe.format(v)}
            tickLine={false}
            axisLine={false}
            tick={{ fill: TEXTE_AXE, fontSize: 12 }}
            width={44}
            allowDecimals={false}
          />
          <Tooltip content={<InfoBulleMois />} cursor={{ stroke: '#94a3b8', strokeWidth: 1 }} />
          <Area
            type="linear" // segments droits : des totaux mensuels, pas de valeurs entre deux mois
            dataKey="total"
            stroke={COULEUR}
            strokeWidth={2}
            fill="url(#degradeEvolution)"
            dot={{ r: 4, fill: COULEUR, stroke: '#ffffff', strokeWidth: 2 }} // points de 8 px + anneau blanc
            activeDot={{ r: 6, fill: COULEUR, stroke: '#ffffff', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
