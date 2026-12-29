import { expect, test } from 'vitest'
import { calendarYear } from './calendar-year'

const daily = new Map([
  ['2025-12-31', { profit: 5, loss: 0, pnl: 5, measure: 5, trades: 1, wins: 1, losses: 0, rMultiple: 1 }],
  ['2026-01-01', { profit: 10, loss: 0, pnl: 10, measure: 10, trades: 2, wins: 1, losses: 0, rMultiple: 2 }],
  ['2026-01-31', { profit: 0, loss: 11, pnl: -11, measure: -11, trades: 3, wins: 0, losses: 3, rMultiple: -1 }],
  ['2026-02-01', { profit: 7, loss: 0, pnl: 7, measure: 7, trades: 1, wins: 1, losses: 0, rMultiple: 1 }],
])

test('YTD includes today, excludes future trades and weights win rate by decided trades', () => {
  const y = calendarYear(daily, 2026, '2026-01-31', 'dollar', null)
  expect(y.months).toHaveLength(12)
  expect(y.months[0]).toMatchObject({ trades: 5, winRate: 25, netPnl: -1, outcome: 'loss' })
  expect(y.months.slice(1).every((m) => m === null)).toBe(true)
  expect(y.tradingDays).toBe(2)
  expect(y.netPnl).toBe(-1)
})

test('R display preserves the cash breakeven band and historical years stop in December', () => {
  const y = calendarYear(daily, 2026, '2026-02-01', 'r', { mode: 'dollar', from: -2, to: 2 })
  expect(y.months[0]).toMatchObject({ netPnl: 1, outcome: 'breakeven' })
  expect(y.netPnl).toBe(2)
  expect(calendarYear(daily, 2025, y.today, 'dollar', null).months[11]?.netPnl).toBe(5)
  expect(calendarYear(daily, 2027, y.today, 'dollar', null).tradingDays).toBe(0)
})

test('weekday rates pool trades and both averages include breakevens', () => {
  const entries = new Map(daily)
  entries.set('2026-01-08', { profit: 0, loss: 6, pnl: -6, measure: -6, trades: 3, wins: 0, losses: 3, rMultiple: -1 })
  const y = calendarYear(entries, 2026, '2026-01-30', 'dollar', null)
  expect(y.weekdays[4]).toEqual({ tradingDays: 2, trades: 5, winRate: 25, netPnl: 4, perTrade: 0.8, perDay: 2 })
  expect(y.weekdays[4]).toEqual(y.overall)
  expect(y.weekdays[0]).toMatchObject({ winRate: null, perTrade: null, perDay: null })
  expect(calendarYear(entries, 2026, y.today, 'r', null).weekdays[4].netPnl).toBe(1)
})

test('Sunday and Saturday are separate and zero decisions give no win rate', () => {
  const entries = new Map(daily)
  entries.set('2026-02-01', { profit: 0, loss: 0, pnl: 0, measure: 0, trades: 1, wins: 0, losses: 0, rMultiple: 0 })
  const y = calendarYear(entries, 2026, '2026-02-01', 'dollar', null)
  expect(y.weekdays[0]).toMatchObject({ winRate: null, perTrade: 0 })
  expect(y.weekdays[6].netPnl).toBe(-11)
  expect(y.weekdays.reduce((s, d) => s + d.netPnl, 0)).toBe(y.netPnl)
})

test('month and year pool trade gains and losses even on days that net to zero', () => {
  const mixed = new Map(daily)
  mixed.set('2026-01-02', { profit: 20, loss: 20, pnl: 0, measure: 0, trades: 2, wins: 1, losses: 1, rMultiple: 0 })
  const y = calendarYear(mixed, 2026, '2026-02-01', 'dollar', null)
  expect(y.months[0]?.profitFactor).toBeCloseTo(30 / 31)
  expect(y.months[1]?.profitFactor).toBe(Infinity)
  expect(y.profitFactor).toBeCloseTo(37 / 31)
  expect(calendarYear(mixed, 2026, '2026-01-02', 'r', null).profitFactor).toBe(1.5)
  expect(calendarYear(mixed, 2027, '2026-02-01', 'dollar', null).profitFactor).toBeNull()
})
