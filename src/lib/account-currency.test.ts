import { describe, expect, it } from 'vitest'
import { accountCurrency, currencyForBroker, reportCurrency } from './account-currency'
import { formatCurrency, compactUnit } from './utils'
const aud = { id: 'aus', tradeCount: 8, currency: 'AUD' }
const usd = { id: 'usa', tradeCount: 3, currency: 'USD' }
describe('Account currency', () => {
  it('accepts AUD and USD and rejects unsupported values', () => {
    expect(accountCurrency.parse('AUD')).toBe('AUD')
    expect(accountCurrency.parse('USD')).toBe('USD')
    expect(accountCurrency.safeParse('EUR').success).toBe(false)
  })
  it('defaults new Trade Nation accounts to AUD', () => {
    expect(currencyForBroker('trade-nation')).toBe('AUD')
    expect(currencyForBroker('generic')).toBe('USD')
  })
  it('respects the selected account and avoids pooling different dollars', () => {
    expect(reportCurrency([aud, usd], null)).toBeNull()
    expect(reportCurrency([aud, usd], ['aus'])).toBe('AUD')
    expect(reportCurrency([aud, usd], ['usa'])).toBe('USD')
    expect(reportCurrency([aud, { ...aud, id: 'other' }], null)).toBe('AUD')
  })
  it('ignores the empty default account when there are AUD trades', () => {
    expect(reportCurrency([{ ...usd, tradeCount: 0 }, aud], null)).toBe('AUD')
  })
  it('keeps values unchanged and preserves R units', () => {
    expect(formatCurrency(-11.47, 'AUD')).toMatch(/^-A(U)?\$11\.47$/)
    expect(compactUnit(22, 'dollar', 'AUD')).toBe('A$22')
    expect(compactUnit(22, 'dollar', 'USD')).toBe('$22')
    expect(compactUnit(1.5, 'r', 'AUD')).toBe('1.5R')
  })
})
