// Keep the return destination local and validate the calendar date before using it.
export function calendarDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1970-01-01') return null
  const d = new Date(value + 'T00:00:00Z')
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : null
}

export function calendarReturn(date: string | null, tradeId: string) {
  const day = calendarDate(date)
  return day ? '/dashboard?' + new URLSearchParams({ calendarDay: day, focusTrade: tradeId }) : '/trades'
}

export function rememberDay(day: string | null, tradeId?: string) {
  const url = new URL(window.location.href)
  if (day) url.searchParams.set('calendarDay', day)
  else url.searchParams.delete('calendarDay')
  if (tradeId) url.searchParams.set('focusTrade', tradeId)
  else url.searchParams.delete('focusTrade')
  // Update this history entry in place. Next's App Router syncs useSearchParams.
  window.history.replaceState(null, '', url)
}
