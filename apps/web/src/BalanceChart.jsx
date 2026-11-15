import { useState } from 'react'
import { formatCents } from '@pitayapay/shared'
import { buildBalanceSeries } from './balanceSeries.js'

// The SVG uses a fixed coordinate space that stretches to the box; markers are HTML so they stay round.
const WIDTH = 320
const HEIGHT = 160
const PAD_TOP = 12
const PAD_BOTTOM = 12

function formatShortDate(isoDate) {
  const [, month, day] = isoDate.split('-')
  return `${day}/${month}`
}

// Time, not list position, sets the x axis, so irregular gaps between transactions look right.
function scaleX(date, firstDate, lastDate) {
  const span = Date.parse(lastDate) - Date.parse(firstDate)
  if (span === 0) return WIDTH / 2
  return ((Date.parse(date) - Date.parse(firstDate)) / span) * WIDTH
}

function scaleY(cents, minCents, maxCents) {
  const range = maxCents - minCents || 1
  return PAD_TOP + (1 - (cents - minCents) / range) * (HEIGHT - PAD_TOP - PAD_BOTTOM)
}

function buildGeometry(points) {
  const firstDate = points[0].date
  const lastDate = points[points.length - 1].date
  const balances = points.map((p) => p.balanceCents)
  // The range always includes zero, so the baseline and negative balances are visible.
  const minCents = Math.min(0, ...balances)
  const maxCents = Math.max(0, ...balances)

  const coords = points.map((p) => ({
    x: scaleX(p.date, firstDate, lastDate),
    y: scaleY(p.balanceCents, minCents, maxCents),
  }))
  const zeroY = scaleY(0, minCents, maxCents)
  const linePath = coords.map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const first = coords[0]
  const last = coords[coords.length - 1]
  const areaPath = `${linePath} L${last.x.toFixed(1)} ${zeroY.toFixed(1)} L${first.x.toFixed(1)} ${zeroY.toFixed(1)} Z`

  return { coords, zeroY, linePath, areaPath }
}

export default function BalanceChart({ transactions }) {
  const [hoverIndex, setHoverIndex] = useState(null)
  const points = buildBalanceSeries(transactions)
  if (points.length === 0) return null

  const { coords, zeroY, linePath, areaPath } = buildGeometry(points)
  const last = points[points.length - 1]
  const hovered = hoverIndex === null ? null : { point: points[hoverIndex], coord: coords[hoverIndex] }

  // Nearest point by x, so the reader aims at a day, not at the 2px line.
  function handlePointer(event) {
    const rect = event.currentTarget.getBoundingClientRect()
    const targetX = ((event.clientX - rect.left) / rect.width) * WIDTH
    let nearest = 0
    coords.forEach(({ x }, i) => {
      if (Math.abs(x - targetX) < Math.abs(coords[nearest].x - targetX)) nearest = i
    })
    setHoverIndex(nearest)
  }

  return (
    <section className="balance-chart" aria-label="Saldo acumulado ao longo do tempo">
      <header className="chart-header">
        <h2>Saldo no período</h2>
        <strong>{formatCents(last.balanceCents)}</strong>
      </header>

      <div
        className="chart-plot"
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={() => setHoverIndex(null)}
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          <line x1="0" x2={WIDTH} y1={zeroY} y2={zeroY} className="chart-baseline" vectorEffect="non-scaling-stroke" />
          {points.length > 1 && (
            <>
              <path d={areaPath} className="chart-area" />
              <path d={linePath} className="chart-line" vectorEffect="non-scaling-stroke" />
            </>
          )}
        </svg>

        <span
          className="chart-end-dot"
          style={{ left: `${(coords.at(-1).x / WIDTH) * 100}%`, top: `${(coords.at(-1).y / HEIGHT) * 100}%` }}
        />

        {hovered && (
          <>
            <span className="chart-crosshair" style={{ left: `${(hovered.coord.x / WIDTH) * 100}%` }} />
            <span
              className="chart-hover-dot"
              style={{ left: `${(hovered.coord.x / WIDTH) * 100}%`, top: `${(hovered.coord.y / HEIGHT) * 100}%` }}
            />
            {/* Clamped so the centered tooltip never spills past the card at the first or last day. */}
            <div className="chart-tooltip" style={{ left: `${Math.min(Math.max((hovered.coord.x / WIDTH) * 100, 20), 80)}%` }}>
              <span className="tooltip-date">{formatShortDate(hovered.point.date)}</span>
              <strong>{formatCents(hovered.point.balanceCents)}</strong>
            </div>
          </>
        )}
      </div>

      <div className="chart-axis">
        <span>{formatShortDate(points[0].date)}</span>
        <span>{formatShortDate(last.date)}</span>
      </div>
    </section>
  )
}
