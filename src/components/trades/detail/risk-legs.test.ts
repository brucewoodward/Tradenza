import { describe, expect, it } from 'vitest'
import { instrumentTickSize, instrumentTickValue } from '@/lib/futures'
import { formatR, realizedR } from '@/lib/r-multiple'
import { allocateLegs, exceedsPosition, positionQty } from './risk-legs'

describe('risk plan position sizing', () => {
  it('restores a 0.1 CFD short saved with one contract and preserves the stop price', () => {
    const qty = positionQty(0.1, 0.1)
    const tick = instrumentTickSize('cfd', 'GERMANY 40')
    const value = instrumentTickValue('cfd', 'GERMANY 40', 1.637)
    const ticks = Math.round((26390.8 - 26363.2) / tick)
    const [stop] = allocateLegs([{ ticks, qty: 1 }], qty)
    expect(stop).toEqual({ ticks: 2760, qty: 0.1 })
    const risk = stop.ticks * stop.qty * value
    expect(risk.toFixed(2)).toBe('4.52')
    expect(formatR(realizedR(4.52, risk))).toBe('1.00R')
    expect(formatR(realizedR(-4.52, risk))).toBe('-1.00R')
    expect(realizedR(4.52, 0)).toBeNull()
  })

  it.each([0.0001, 0.1, 1, 1.5, 3])('keeps %s units on a new plan', (qty) => {
    expect(allocateLegs(undefined, positionQty(0, qty))).toEqual([{ ticks: 0, qty }])
  })

  it('allows fractional partial exits without false overflow or a phantom contract', () => {
    const total = positionQty(0.1 + 0.2, 0.3)
    expect(total).toBe(0.3)
    const split = (qty: number) =>
      allocateLegs(
        [
          { qty: 1, ticks: 4 },
          { qty, ticks: 8 },
        ],
        total,
      )
    expect(split(0.2)[0].qty).toBe(0.1)
    expect(exceedsPosition(split(0.2), total)).toBe(false)
    expect(split(0.3)[0].qty).toBe(0)
    expect(exceedsPosition(split(0.4), total)).toBe(true)
  })
})
