'use client'

import { useState } from 'react'
import { useDropzone } from 'react-dropzone'
import Papa from 'papaparse'
import { FileUp, Loader2 } from 'lucide-react'
import { decodeHistory, tradeNation, tnMapping } from '@/lib/trade-nation'
import { importTradesCsv, type WizardImportResult } from '@/lib/actions/wizard'
import { handleRateLimit } from '@/components/ui/rate-limit-toast'
import { getActionErrorMessage } from '@/lib/action-error-message'
import ImportResultCard from './ImportResultCard'
import { useRouter } from 'next/navigation'
import { setAccountsFilter } from '@/lib/global-filters'

const secondary = 'rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50'
const primary =
  'rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50'

function downloadAudit(audit: string[][]) {
  const csv = Papa.unparse([['Timestamp', 'Serial', 'Action', 'Instrument', 'Currency', 'Original', 'AUD'], ...audit], {
    escapeFormulae: /^[=+@\t\r]|^-(?!\d+(?:\.\d+)?$)/,
  })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  link.download = 'adjustments.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export default function TradeNationUpload({ accountId }: { accountId: string }) {
  const router = useRouter()
  const [preview, setPreview] = useState<(ReturnType<typeof tradeNation> & { filename: string }) | null>(null)
  const [result, setResult] = useState<WizardImportResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  function reset() {
    setPreview(null)
    setError('')
    setResult(null)
  }
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'text/csv': ['.csv'] },
    maxFiles: 1,
    disabled: busy,
    onDropRejected: () => setError('Choose a single Transaction History CSV.'),
    onDropAccepted: async ([file]) => {
      reset()
      setBusy(true)
      try {
        if (file.size > 32 * 1024 * 1024) throw Error('Export a shorter period. The file limit is 32 MB.')
        const data = tradeNation(decodeHistory(await file.arrayBuffer()))
        if (!data.rows.length && !data.audit.length) throw Error('No transactions found.')
        setPreview({ ...data, filename: file.name })
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not read this CSV.')
      } finally {
        setBusy(false)
      }
    },
  })
  async function save() {
    if (!preview || busy) return
    setError('')
    setBusy(true)
    try {
      const res = await importTradesCsv({
        accountId,
        filename: preview.filename,
        timezone: 'UTC',
        assetClass: 'cfd',
        source: 'trade-nation',
        mapping: tnMapping,
        rows: preview.rows,
      })
      if (!handleRateLimit(res)) setResult(res)
    } catch (e) {
      setError(getActionErrorMessage(e, 'addTrades.upload.importError'))
    } finally {
      setBusy(false)
    }
  }
  const auditButton = preview?.audit.length ? (
    <button className={secondary} onClick={() => downloadAudit(preview.audit)}>
      Download adjustments.csv
    </button>
  ) : null
  if (result)
    return (
      <ImportResultCard
        className="mx-auto max-w-xl"
        outcome={result}
        actions={
          <>
            {auditButton}
            <button className={secondary} onClick={reset}>
              Import another
            </button>
            <button
              className={primary}
              onClick={async () => {
                await setAccountsFilter([accountId]).catch(() => {})
                router.push('/trades')
              }}
            >
              View trades
            </button>
          </>
        }
      />
    )
  return (
    <section className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-border bg-card p-6">
      <div>
        <h2 className="text-lg font-semibold">Trade Nation · Transaction History</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Use the original AUD account CSV, including all partial exits and currency conversions. London times are
          converted to UTC automatically.
        </p>
      </div>
      {!preview ? (
        <div
          {...getRootProps()}
          className="cursor-pointer rounded-xl border border-dashed border-border p-10 text-center hover:bg-accent"
        >
          <input {...getInputProps()} />
          <FileUp className="mx-auto mb-3 h-6 w-6 text-primary" />
          {isDragActive ? 'Drop CSV here' : 'Drop your CSV here or click to browse'}
        </div>
      ) : (
        <>
          <p className="truncate text-sm font-medium">{preview.filename}</p>
          <dl className="grid grid-cols-2 gap-4 rounded-xl bg-muted/40 p-4 sm:grid-cols-4">
            {Object.entries({
              Positions: preview.positions,
              'Trade P&L': preview.net,
              Adjustments: preview.adjustments,
              'Ledger total': preview.ledger,
            }).map(([name, value]) => (
              <div key={name}>
                <dt className="text-xs text-muted-foreground">{name}</dt>
                <dd
                  className={
                    'mt-1 font-semibold tabular ' +
                    (name === 'Positions' || !Number(value) ? '' : Number(value) < 0 ? 'text-loss' : 'text-profit')
                  }
                >
                  {name === 'Positions' ? value : 'AUD ' + value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground">
            File totals include previously imported trades. {preview.rows.length} exits will be checked for duplicates
            in this account. {preview.audit.length} funding or dividend adjustments are excluded from trades.
          </p>
          {!!preview.rows.length && (
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-xs tabular">
                <caption className="pb-2 text-left font-medium">Latest exits · UTC</caption>
                <thead className="text-muted-foreground">
                  <tr>
                    {['Instrument', 'Side', 'Size', 'Entry', 'Exit', 'P&L (AUD)'].map((label) => (
                      <th key={label} className="py-2 pr-3 font-medium">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.rows
                    .slice(-5)
                    .reverse()
                    .map((row, i) => (
                      <tr className="border-t border-border" key={i}>
                        {[
                          row.symbol,
                          row.side,
                          row.quantity,
                          row.entryDate.replace('T', ' ').slice(0, 19),
                          row.exitDate.replace('T', ' ').slice(0, 19),
                          row.netPnl,
                        ].map((v, j) => (
                          <td className="py-2 pr-3" key={j}>
                            {v}
                          </td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            {auditButton}
            <button className={secondary} disabled={busy} onClick={reset}>
              Change file
            </button>
            <button className={primary} disabled={!preview.rows.length || busy} onClick={save}>
              Import trades
            </button>
          </div>
        </>
      )}
      {busy && <Loader2 className="h-5 w-5 animate-spin" />}
      {error && (
        <p role="alert" className="text-sm text-loss">
          {error}
        </p>
      )}
    </section>
  )
}
