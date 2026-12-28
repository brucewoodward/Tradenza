import Papa from 'papaparse'
import { MAX_TRADE_ROWS } from './actions/wizard-helpers'

const columns = [
  'Transaction Date',
  'Serial',
  'Action',
  'Description',
  'Amount',
  'Open date',
  'Opening',
  'Closing',
  'P/L',
  'Currency',
]
const trades = ['Trade Receivable', 'Trade Payable']
const adjustments = ['Funding Refund', 'Funding Charges', 'Trading Adjustment(Div)']
const fx = ['Fund payable', 'Fund receivable']
const london = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

// For modern London timestamps exactly one of GMT and BST must round-trip.
function utc(value: string) {
  const parts = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d):(\d\d)$/.exec(value)
  if (!parts) throw Error('Invalid Trade Nation date ' + value)
  const [, d, m, y, h, i, s] = parts.map(Number)
  const wall = Date.UTC(y, m - 1, d, h, i, s)
  const valid = [wall, wall - 3600000].filter((t) => london.format(t).replace(',', '') === value)
  if (valid.length !== 1) throw Error('Invalid or ambiguous London time ' + value + '. Check the original transaction.')
  return new Date(valid[0]).toISOString().replace('.000Z', 'Z')
}

export function decodeHistory(bytes: ArrayBuffer) {
  const [a, b] = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength))
  const encoding = a === 255 && b === 254 ? 'utf-16le' : a === 254 && b === 255 ? 'utf-16be' : 'utf-8'
  return new TextDecoder(encoding, { fatal: true }).decode(bytes)
}

type Row = Record<string, string>
type Posting = { row: Row; cents: number }
type Settlement = { aud: number; rate: number | null }
const money = (cents: number) => (cents / 100).toFixed(2)
function number(row: Row, key: string) {
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(row[key]) || !Number.isFinite(+row[key]))
    throw Error('Invalid ' + key + ' for TN ' + row.Serial)
  return +row[key]
}
function append<T>(map: Map<string, T[]>, key: string, item: T) {
  const group = map.get(key) ?? []
  group.push(item)
  map.set(key, group)
}

// A conversion is a pair of opposite postings. Group by time, direction and
// printed rate, then match magnitudes, independent of the order in the CSV.
function settle(batch: Posting[]) {
  const pairs = new Map<string, { src: string; dst: string; rate: number; paid: number[]; received: number[] }>()
  const amounts = new Map<string, Settlement[]>()
  const pending = new Map<string, Posting[]>()
  const result: { posting: Posting; amount: Settlement }[] = []
  for (const posting of batch) {
    const { row, cents } = posting
    const { Currency: cur, Action, Description, Serial } = row
    if (!fx.includes(Action)) {
      if (cur === 'AUD' || !cents) result.push({ posting, amount: { aud: cents, rate: cur === 'AUD' ? 1 : null } })
      else append(pending, cur + ':' + cents, posting)
      continue
    }
    const debit = Action === 'Fund payable'
    const match = /^Currency conversion (from|to) ([A-Z]{3})-C (to|from) ([A-Z]{3})-C @ (\d+(?:\.\d+)?)$/.exec(
      Description,
    )
    if (
      !match ||
      match[1] !== (debit ? 'from' : 'to') ||
      match[3] === match[1] ||
      match[2] !== cur ||
      (debit ? cents > 0 : cents < 0)
    )
      throw Error('Invalid conversion ' + Serial)
    const src = debit ? cur : match[4],
      dst = debit ? match[4] : cur,
      rate = +match[5]
    if (!(rate > 0 && Number.isFinite(rate)) || (src === 'AUD') === (dst === 'AUD'))
      throw Error('Expected an AUD conversion for ' + Serial)
    const key = src + dst + rate
    const pair = pairs.get(key) ?? { src, dst, rate, paid: [] as number[], received: [] as number[] }
    if (debit) pair.paid.push(-cents)
    else pair.received.push(cents)
    pairs.set(key, pair)
  }
  for (const { src, dst, rate, paid, received } of pairs.values()) {
    if (paid.length !== received.length) throw Error('Incomplete conversion ' + src + ' to ' + dst)
    paid.sort((a, b) => a - b)
    received.sort((a, b) => a - b)
    paid.forEach((p, i) => {
      const r = received[i]
      // Allow for posted cents and the six decimal places of the FX quote.
      if (Math.abs(p * rate - r) > 1.5 * (src === 'AUD' ? rate : 1) + p * 0.0000005 + 1e-8)
        throw Error('Conversion rate mismatch ' + src + ' to ' + dst)
      if (src === 'AUD') append(amounts, dst + ':' + -r, { aud: -p, rate: 1 / rate })
      else append(amounts, src + ':' + p, { aud: r, rate })
    })
  }
  for (const [key, items] of pending) {
    const matches = amounts.get(key)
    if (
      !matches ||
      matches.length !== items.length ||
      matches.some((m) => m.aud !== matches[0].aud || m.rate !== matches[0].rate)
    )
      throw Error('Missing or ambiguous conversion for TN ' + items[0].row.Serial)
    for (const posting of items) result.push({ posting, amount: matches[0] })
    amounts.delete(key)
  }
  if (amounts.size) throw Error('Unmatched currency conversion')
  return result
}

export const tnMapping = {
  symbol: 'symbol',
  side: 'side',
  quantity: 'quantity',
  entryPrice: 'entryPrice',
  exitPrice: 'exitPrice',
  entryDate: 'entryDate',
  exitDate: 'exitDate',
  grossPnl: 'netPnl',
  netPnl: 'netPnl',
  multiplier: 'multiplier',
  notes: 'notes',
}

export function tradeNation(text: string) {
  const parsed = Papa.parse<Row>(text, {
    header: true,
    delimiter: ',',
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
    transform: (v) => v.trim(),
  })
  const missing = columns.filter((c) => !parsed.meta.fields?.includes(c))
  if (missing.length) throw Error('Missing Trade Nation columns: ' + missing.join(', '))
  if (parsed.errors.length || parsed.meta.renamedHeaders)
    throw Error(parsed.errors[0]?.message ?? 'Repeated column heading')
  const groups = new Map<string, Posting[]>(),
    seen = new Set<string>()
  let ledger = 0,
    net = 0,
    other = 0
  for (const row of parsed.data) {
    const key = row.Action + ':' + row.Serial
    if (
      !/^\d+$/.test(row.Serial) ||
      !row.Description ||
      !/^([A-Z]{3})$/.test(row.Currency) ||
      seen.has(key) ||
      ![...trades, ...adjustments, ...fx].includes(row.Action)
    )
      throw Error('Unknown, invalid or repeated transaction ' + key)
    seen.add(key)
    const raw = number(row, 'P/L') * 100,
      cents = Math.round(raw)
    if (!Number.isSafeInteger(cents) || Math.abs(raw - cents) > 1e-6) throw Error('Invalid posted amount ' + key)
    if (row.Currency === 'AUD') ledger += cents
    append(groups, utc(row['Transaction Date']), { row, cents })
  }
  const rows: Row[] = [],
    audit: string[][] = []
  const positions = new Map<string, { price: number; notes: string[]; rows: Row[] }>()
  for (const exitDate of [...groups.keys()].sort()) {
    try {
      for (const {
        posting: { row, cents },
        amount: { aud, rate },
      } of settle(groups.get(exitDate)!)) {
        const { Description: symbol, Serial: id, Currency: cur } = row
        if (adjustments.includes(row.Action)) {
          audit.push([exitDate, id, row.Action, symbol, cur, money(cents), money(aud)])
          other += aud
          continue
        }
        const entryDate = utc(row['Open date'])
        const price = number(row, 'Opening'),
          move = number(row, 'Closing') - price
        const factor = /^[A-Z]{3}\/[A-Z]{3}$/.test(symbol) ? 100000 : 1
        let qty = number(row, 'Amount')
        let note = 'TN ' + id + ' ' + cur + ' ' + money(cents) + ' AUD ' + money(aud)
        if (!qty && move && cents && factor === 100000) {
          const implied = cents / 100 / (move * factor)
          qty = Math.round(implied * 10000) / 10000
          if (Math.abs(qty) >= 0.005 || Math.abs(qty - implied) > 1e-10) throw Error('Uncertain quantity for TN ' + id)
          note += ' (inferred signed lots ' + qty + ')'
        }
        if (!qty || move * qty * cents < 0 || exitDate < entryDate)
          throw Error('Invalid direction, quantity or dates for TN ' + id)
        const side = qty > 0 ? 'Long' : 'Short'
        const key = JSON.stringify([symbol.toUpperCase(), side, entryDate])
        const group = positions.get(key) ?? { price, notes: [] as string[], rows: [] as Row[] }
        if (group.price !== price) throw Error('Conflicting entry prices at the same time for TN ' + id)
        const trade = {
          symbol,
          side,
          quantity: String(Math.abs(qty)),
          entryPrice: row.Opening,
          exitPrice: row.Closing,
          entryDate,
          exitDate,
          netPnl: money(aud),
          multiplier: rate ? (rate * factor).toFixed(8) : '',
          notes: '',
        }
        group.notes.push(note)
        group.rows.push(trade)
        positions.set(key, group)
        rows.push(trade)
        net += aud
      }
    } catch (e) {
      throw Error(exitDate + ' — ' + (e instanceof Error ? e.message : String(e)))
    }
  }
  if (rows.length > MAX_TRADE_ROWS) throw Error('Export a shorter period with at most ' + MAX_TRADE_ROWS + ' exits.')
  if (net + other !== ledger) throw Error('AUD ledger does not balance.')
  for (const group of positions.values()) {
    const notes = group.notes.join(' | ')
    for (const trade of group.rows) trade.notes = notes
  }
  return { rows, audit, positions: positions.size, net: money(net), adjustments: money(other), ledger: money(ledger) }
}
