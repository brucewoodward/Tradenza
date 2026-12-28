import { describe, expect, it } from 'vitest'
import { drawdownDuration, durationLabel } from './drawdown-duration'
import { buildWidgetData } from './compute'

const hour = 3600000
function trade(entry: number, exit: number, pnl: number) {
  return { entryDatetime: new Date(entry * hour), exitDatetime: new Date(exit * hour), netPnl: String(pnl) }
}

describe('drawdown duration', () => {
  it('has no ongoing drawdown at a high or without trades', () => {
    expect(buildWidgetData([], 'UTC', 'dollar').zella.drawdown).toEqual({ longestMs: 0, ongoingMs: null })
    expect(drawdownDuration([trade(0, 1, 1), trade(2, 4, 0)])).toEqual({ longestMs: 0, ongoingMs: null })
  })
  it('counts initial losses from first entry through exact recovery', () => {
    expect(drawdownDuration([trade(0, 1, -0.1), trade(2, 3, -0.2), trade(4, 5, 0.3)])).toEqual({
      longestMs: 5 * hour,
      ongoingMs: null,
    })
  })
  it('uses close order and measures through recovery, including weekends', () => {
    expect(drawdownDuration([trade(0, 1, 5), trade(2, 73, 3), trade(3, 4, -2), trade(80, 81, -1)])).toEqual({
      longestMs: 72 * hour,
      ongoingMs: 8 * hour,
    })
  })
  it('combines simultaneous closes and includes an unfinished longest period', () => {
    expect(
      drawdownDuration([trade(0, 1, 3), trade(1, 2, 4), trade(1, 2, -4), trade(2, 3, -1), trade(4, 7, 0.5)]),
    ).toEqual({ longestMs: 5 * hour, ongoingMs: 5 * hour })
  })
  it('formats elapsed days, hours and minutes', () => {
    expect([0, 5000, 60000, 49 * hour + 120000].map(durationLabel)).toEqual(['0m', '<1m', '1m', '2d 1h 2m'])
  })
})
