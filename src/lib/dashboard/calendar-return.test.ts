import { expect, test } from 'vitest'
import { calendarDate, calendarReturn, reviewTradeHref, tradeReturn } from './calendar-return'

test('calendar return keeps the original local date and encodes the selected trade', () => {
  expect(calendarReturn('2026-12-15', 'tn-1')).toBe('/dashboard?calendarDay=2026-12-15&focusTrade=tn-1')
  expect(calendarDate('2024-02-29')).toBe('2024-02-29')
  expect(calendarReturn('2025-12-31', 'a&b')).toContain('focusTrade=a%26b')
})

test('trade list and malformed return links fall back to the trade list', () => {
  for (const value of [null, '', '2026-02-29', '2026-04-31', '2026-13-01', 'https://example.com', '1969-12-31']) {
    expect(calendarReturn(value, 'tn-1')).toBe('/trades')
  }
})

test('a trade returns to its review date and preserves the dashboard or Discipline origin', () => {
  for (const dashboard of [true, false]) {
    const url = new URL(reviewTradeHref('tn-1', '2026-12-15', dashboard), 'https://local.test')
    expect(url.pathname).toBe('/trades/tn-1')
    expect(tradeReturn(url.searchParams, 'tn-1')).toEqual({
      href: '/progress/2026-12-15' + (dashboard ? '?from=dashboard' : ''),
      label: 'trades.detail.backToReview',
    })
  }
})

test('review links accept only local dates and preserve calendar and trade list defaults', () => {
  const back = (query: string) => tradeReturn(new URLSearchParams(query), 'tn-1').href
  expect(back('reviewDay=2026-02-30&from=dashboard')).toBe('/trades')
  expect(back('reviewDay=2026-01-01&from=https://example.com')).toBe('/progress/2026-01-01')
  expect(back('calendarDay=2026-12-15')).toBe('/dashboard?calendarDay=2026-12-15&focusTrade=tn-1')
  expect(back('')).toBe('/trades')
})
