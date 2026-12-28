import type { Row } from './compute'

// Measure realised P&L in close order. Combine simultaneous fills before
// checking the peak so arbitrary database ordering cannot create a new high.
export function drawdownDuration(rows: Pick<Row, 'entryDatetime' | 'exitDatetime' | 'netPnl'>[]) {
  const closes = new Map<number, number>()
  let peakTime = Infinity
  for (const row of rows) {
    const entry = row.entryDatetime.getTime()
    const close = row.exitDatetime?.getTime() ?? entry
    peakTime = Math.min(peakTime, entry, close)
    closes.set(close, (closes.get(close) ?? 0) + Number(row.netPnl ?? 0))
  }

  // Start at zero equity so an initial loss counts. Stop at the last
  // observation, even when the user is reviewing a historical date range.
  let underwater = 0
  let longestMs = 0
  let ongoingMs: number | null = null
  for (const [time, pnl] of [...closes].sort(([a], [b]) => a - b)) {
    const elapsed = time - peakTime
    if (underwater > 0 || pnl < 0) longestMs = Math.max(longestMs, elapsed)
    // Match the eight decimal places of trades.netPnl at break-even.
    underwater = Math.max(0, Math.round((underwater - pnl) * 1e8) / 1e8)
    if (underwater === 0) peakTime = time
    ongoingMs = underwater > 0 ? elapsed : null
  }
  return { longestMs, ongoingMs }
}

export function durationLabel(ms: number) {
  if (ms < 60000) return ms === 0 ? '0m' : '<1m'
  const minutes = Math.floor(ms / 60000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  return [days && days + 'd', hours % 24 && (hours % 24) + 'h', minutes % 60 && (minutes % 60) + 'm']
    .filter(Boolean)
    .join(' ')
}
