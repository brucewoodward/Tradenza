import { expect, test } from 'vitest'
import { monthStats } from './month-stats'

test('pool individual gains and losses, omitting trades in the breakeven band', () => {
  const stats = monthStats()
  stats.add(20, 'win')
  stats.add(-10, 'loss')
  stats.add(-5, 'loss')
  stats.add(1, 'breakeven')
  expect(stats.result().monthProfitFactor).toBeCloseTo(20 / 15)
  expect(stats.result().monthWinRate).toBeCloseTo(100 / 3)
})

test('distinguish unavailable figures from one-sided months', () => {
  const stats = monthStats()
  const empty = { monthProfitFactor: null, monthWinRate: null }
  expect(stats.result()).toEqual(empty)
  stats.add(0, 'breakeven')
  expect(stats.result()).toEqual(empty)
  stats.add(5, 'win')
  expect(stats.result()).toEqual({ monthProfitFactor: Infinity, monthWinRate: 100 })
  const losses = monthStats()
  losses.add(-3, 'loss')
  expect(losses.result()).toEqual({ monthProfitFactor: 0, monthWinRate: 0 })
})
