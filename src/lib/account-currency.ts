import { z } from 'zod'

export const accountCurrency = z.enum(['USD', 'AUD'])
export type AccountCurrency = z.infer<typeof accountCurrency>

export function currencyForBroker(broker: string | null): AccountCurrency {
  return broker === 'trade-nation' ? 'AUD' : 'USD'
}

// An empty default account should not force an otherwise AUD-only journal
// into a mixed-currency view. Currency is a unit, never an FX conversion.
export function reportCurrency(
  accounts: readonly { id: string; currency: string; tradeCount: number }[],
  ids: string[] | null,
) {
  const selected = accounts.filter((a) => !ids?.length || ids.includes(a.id))
  const populated = selected.filter((a) => a.tradeCount > 0)
  const currencies = new Set((populated.length ? populated : selected).map((a) => a.currency))
  if (populated.length && currencies.size > 1) return null
  return populated[0]?.currency ?? selected[0]?.currency ?? 'USD'
}
