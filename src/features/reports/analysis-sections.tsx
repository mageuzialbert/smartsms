import { useMemo, useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { Button } from '@/components/ui/button'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatNumber } from '@/lib/format'

import { DELIVERY, SMS_TYPES, dailyParts, type Analysis } from './api'

const chartConfig = { parts: { label: 'SMS parts', color: 'var(--chart-1)' } } satisfies ChartConfig

export interface Period {
  from: string
  to: string
}

/**
 * From/To dates and a Show button. `shown` is the period the server answered with (it fills the
 * inputs until the user types); `onShow` gets null when either date is empty (the server default).
 * `children` go before the button, e.g. a customer filter.
 */
export function PeriodForm({ shown, busy, onShow, children }: { shown?: Period; busy: boolean; onShow: (period: Period | null) => void; children?: ReactNode }) {
  const [draft, setDraft] = useState({ from: '', to: '' })
  return (
    <form
      className="glass-panel mb-4 flex flex-wrap items-end gap-3 rounded-xl p-4"
      onSubmit={(event) => {
        event.preventDefault()
        const period = { from: draft.from || shown?.from || '', to: draft.to || shown?.to || '' }
        onShow(period.from && period.to ? period : null)
      }}
    >
      <div className="grid gap-1">
        <Label htmlFor="period-from" className="text-meta font-semibold text-ink-muted">
          From
        </Label>
        <Input id="period-from" type="date" className="h-9 bg-card" value={draft.from || shown?.from || ''} onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="period-to" className="text-meta font-semibold text-ink-muted">
          To
        </Label>
        <Input id="period-to" type="date" className="h-9 bg-card" value={draft.to || shown?.to || ''} onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
      </div>
      {children}
      <Button type="submit" disabled={busy}>
        Show
      </Button>
      {shown && (
        <span className="ml-auto text-meta text-ink-muted">
          {formatDate(shown.from)} – {formatDate(shown.to)}
        </span>
      )}
    </form>
  )
}

/** Totals, parts per day and the per-type table of an analysis (customer Analyze and admin Reports dashboard). `children` go after the chart. */
export function AnalysisSections({ data, children }: { data: Analysis; children?: ReactNode }) {
  const daily = useMemo(() => dailyParts(data.daily), [data])
  const largest = Math.max(1, ...data.totals.map((row) => row.parts))

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Tile label="Messages" value={data.counts.total} />
        {DELIVERY.filter((item) => ['delivered', 'undelivered', 'failed'].includes(item.key)).map((item) => (
          <Tile key={item.key} label={item.label} value={data.counts[item.key]} />
        ))}
      </div>

      <section className="glass-panel rounded-xl p-5">
        <h2 className="text-title font-extrabold text-ink">SMS parts per day</h2>
        {daily.length === 0 ? (
          <p className="py-12 text-center text-body text-ink-muted">No message in this period.</p>
        ) : (
          <ChartContainer config={chartConfig} className="mt-4 aspect-auto h-64 w-full">
            <BarChart data={daily} margin={{ left: 0, right: 8, top: 8 }} barCategoryGap={2}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} tickFormatter={(value: string) => formatDate(value).replace(/ \d{4}$/, '')} />
              <YAxis tickLine={false} axisLine={false} width={44} allowDecimals={false} />
              <ChartTooltip cursor={{ fillOpacity: 0.4 }} content={<ChartTooltipContent labelFormatter={(value) => formatDate(String(value))} />} />
              <Bar dataKey="parts" fill="var(--color-parts)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ChartContainer>
        )}
      </section>

      {children}
      <section className="glass-panel overflow-hidden rounded-xl">
        <h2 className="px-5 pt-5 text-title font-extrabold text-ink">By type</h2>
        <Table className="mt-3">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Type</TableHead>
              <TableHead className="w-1/3">SMS parts</TableHead>
              <TableHead className="text-right">Messages</TableHead>
              <TableHead className="text-right">Delivered</TableHead>
              <TableHead className="pr-5 text-right">Cost (delivered)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.totals.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-ink-muted">
                  No message in this period.
                </TableCell>
              </TableRow>
            )}
            {data.totals.map((row) => (
              <TableRow key={row.type}>
                <TableCell className="pl-5 font-semibold text-ink">{SMS_TYPES[row.type] ?? row.type}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 rounded-full bg-ink-muted/10">
                      <div className="h-2 rounded-full bg-[var(--chart-1)]" style={{ width: `${(row.parts / largest) * 100}%` }} />
                    </div>
                    <span className="w-14 text-right text-ink tabular-nums">{formatNumber(row.parts)}</span>
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(row.messages)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumber(row.delivered)}</TableCell>
                <TableCell className="pr-5 text-right tabular-nums">{formatNumber(row.cost)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  )
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="glass-panel grid gap-0.5 rounded-xl px-4 py-3">
      <span className="text-meta font-semibold text-ink-muted">{label}</span>
      <span className="text-display font-extrabold text-ink tabular-nums">{formatNumber(value)}</span>
    </div>
  )
}
