import { calcProfitFactor, calcWinRate } from '@/lib/utils'
import type { Outcome } from '@/lib/breakeven'

// Accumulate individual trade results before the calendar nets them into days.
export function monthStats() {
  let wins = 0
  let losses = 0
  let profit = 0
  let loss = 0
  return {
    add(pnl: number, outcome: Outcome) {
      if (outcome === 'win') {
        wins++
        profit += pnl
      } else if (outcome === 'loss') {
        losses++
        loss += Math.abs(pnl)
      }
    },
    result() {
      return {
        monthProfitFactor: wins + losses ? calcProfitFactor(profit, loss) : null,
        monthWinRate: wins + losses ? calcWinRate(wins, wins + losses) : null,
      }
    },
  }
}
