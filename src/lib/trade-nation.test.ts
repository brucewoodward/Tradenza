import { it, expect, describe } from 'vitest'
import { tradeNation, decodeHistory } from './trade-nation'
import { tnSerials } from './trade-nation-ids'

const header = 'Transaction Date,Serial,Action,Description,Amount,Open date,Opening,Closing,P/L,Currency'
const summer = '01/07/2026 12:00:00'
const trade = summer + ',10,Trade Receivable,Germany 40,0.10,01/07/2026 00:10:00,20000,20010,1.00,EUR'
const paid = summer + ',11,Fund payable,Currency conversion from EUR-C to AUD-C @ 1.600010,,,,,-1.00,EUR'
const received = summer + ',12,Fund receivable,Currency conversion to AUD-C from EUR-C @ 1.600010,,,,,1.60,AUD'
const local = '01/12/2026 01:00:00,14,Trade Payable,Australia 200,-0.10,01/12/2026 00:00:00,8000,8010,-1.00,AUD'
const fee = summer + ',20,Funding Charges,Australia 200,,,,,-0.05,AUD'
const csv = (...lines: string[]) => [header, ...lines].join('\r\n')
describe('Trade Nation AUD statement', () => {
  it('pairs unordered conversions, honours posted cents and keeps adjustments separate', () => {
    const result = tradeNation(csv(received, fee, trade, paid, local))
    expect(result.rows[0]).toMatchObject({
      entryDate: '2026-06-30T23:10:00Z',
      exitDate: '2026-07-01T11:00:00Z',
      netPnl: '1.60',
      multiplier: '1.60001000',
      notes: 'TN 10 EUR 1.00 AUD 1.60',
    })
    expect(result.rows[1]).toMatchObject({ entryDate: '2026-12-01T00:00:00Z', side: 'Short', quantity: '0.1' })
    expect(result).toMatchObject({ positions: 2, net: '0.60', adjustments: '-0.05', ledger: '0.55' })
  })
  it('groups partial exits with both references', () => {
    const result = tradeNation(csv(local, local.replace(',14,', ',15,').replace('01:00:00', '02:00:00')))
    expect(result.positions).toBe(1)
    expect(result.rows.map((r) => tnSerials(r.notes))).toEqual([
      ['14', '15'],
      ['14', '15'],
    ])
  })
  it('decodes UTF-16 with BOM', () => {
    const bytes = Uint8Array.from(Buffer.from('\uFEFF' + csv(local), 'utf16le'))
    expect(tradeNation(decodeHistory(bytes.buffer)).net).toBe('-1.00')
  })
  it('rejects missing legs, incorrect amounts and repeats', () => {
    expect(() => tradeNation(csv(trade, paid))).toThrow(/Incomplete/)
    expect(() => tradeNation(csv(trade, paid, received.replace('1.60,AUD', '9.00,AUD')))).toThrow(/rate mismatch/)
    expect(() => tradeNation(csv(local, local))).toThrow(/repeated/)
  })
  it.each(['29/03/2026', '25/10/2026'])('rejects missing or ambiguous London times on %s', (date) => {
    expect(() => tradeNation(csv(local.replace('01/12/2026', date)))).toThrow(/London/)
  })
})
