import { classifyMeasure, type BreakevenConfig } from '@/lib/breakeven'
import { calcWinRate, type DisplayUnit } from '@/lib/utils'
import type { CalendarDay, WeekdayResult } from './types'

export type CalendarTotals = {
  pnl: number
  measure: number
  trades: number
  wins: number
  losses: number
  rMultiple: number
}

export function calendarYear(
  byDay: Map<string, CalendarTotals>,
  year: number,
  today: string,
  unit: DisplayUnit,
  band: BreakevenConfig | null,
) {
  const totals = new Map<string, CalendarTotals>()
  const empty = () => ({ tradingDays: 0, trades: 0, wins: 0, losses: 0, value: 0 })
  const weekdays = Array.from({ length: 7 }, empty)
  const overall = empty()
  function result(row: ReturnType<typeof empty>): WeekdayResult {
    const { tradingDays, trades, wins, losses, value } = row
    const netPnl = unit === 'r' ? value : value / 100
    return {
      tradingDays,
      trades,
      netPnl,
      winRate: wins + losses ? calcWinRate(wins, wins + losses) : null,
      perTrade: trades ? netPnl / trades : null,
      perDay: tradingDays ? netPnl / tradingDays : null,
    }
  }
  for (const [date, d] of byDay) {
    if (!date.startsWith(year + '-') || date > today || !d.trades) continue
    const key = date.slice(0, 7)
    const m = totals.get(key) ?? { pnl: 0, measure: 0, trades: 0, wins: 0, losses: 0, rMultiple: 0 }
    m.pnl += d.pnl
    m.measure += d.measure
    m.trades += d.trades
    m.wins += d.wins
    m.losses += d.losses
    m.rMultiple += d.rMultiple
    totals.set(key, m)
    // The date key already uses the journal timezone. Avoid a second timezone shift.
    const index = new Date(date + 'T00:00:00Z').getUTCDay()
    for (const row of [weekdays[index], overall]) {
      row.tradingDays++
      row.trades += d.trades
      row.wins += d.wins
      row.losses += d.losses
      row.value += unit === 'r' ? d.rMultiple : Math.round(d.pnl * 100)
    }
  }
  const months = Array.from({ length: 12 }, (_, i): CalendarDay | null => {
    const date = year + '-' + String(i + 1).padStart(2, '0')
    const m = totals.get(date)
    if (!m) return null
    return {
      date,
      netPnl: unit === 'r' ? m.rMultiple : m.pnl,
      trades: m.trades,
      wins: m.wins,
      losses: m.losses,
      rMultiple: m.rMultiple,
      winRate: calcWinRate(m.wins, m.wins + m.losses),
      outcome: classifyMeasure(Number(m.measure.toFixed(10)), band),
    }
  })
  const summary = result(overall)
  return {
    today,
    months,
    tradingDays: summary.tradingDays,
    netPnl: summary.netPnl,
    weekdays: weekdays.map(result),
    overall: summary,
  }
}
