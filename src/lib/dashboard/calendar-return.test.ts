import { expect, test } from 'vitest'
import { calendarDate, calendarReturn } from './calendar-return'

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
