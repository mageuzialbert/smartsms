import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { FilterSelect } from '@/components/filter-select'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { SMS_TYPES } from '@/features/reports/api'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import { DIRECTIONS, dailySeries, describeChange, periodTotals, type DirectionFilter, type RecentMessages, type Trend } from './api'

const chartConfig = { messages: { label: 'Messages', color: 'var(--chart-1)' } } satisfies ChartConfig

/** Messages per day over the last 30 days, by type and direction, against the 30 days before (both dashboards). */
export function RecentMessagesChart({ recent }: { recent: RecentMessages }) {
  const [type, setType] = useState<string | null>(null)
  const [direction, setDirection] = useState<DirectionFilter>('all')
  const types = useMemo(() => [...new Set([...recent.daily, ...recent.previous].map((row) => row.type))].sort(), [recent])
  const series = useMemo(() => dailySeries(recent, type ?? 'all', direction), [recent, type, direction])
  const totals = periodTotals(recent, type ?? 'all', direction)
  const change = describeChange(totals.current, totals.previous)

  return (
    <section className="glass-panel rounded-xl p-5" aria-labelledby="recent-heading">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 id="recent-heading" className="text-title font-semibold text-ink">
            Messages per day, last 30 days
          </h2>
          <p className="flex flex-wrap items-center gap-x-1.5 text-meta text-ink-muted tabular-nums">
            {formatNumber(totals.current)} in all
            {change && (
              <>
                <span aria-hidden>·</span>
                <TrendNote trend={change.trend}>{change.label}</TrendNote>
              </>
            )}
          </p>
        </div>
        <FilterSelect
          label="Message type"
          allLabel="All types"
          value={type}
          options={types.map((value) => ({ value, label: SMS_TYPES[value] ?? value }))}
          onChange={setType}
        />
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={direction}
          onValueChange={(value) => value && setDirection(value as DirectionFilter)}
          aria-label="Direction"
        >
          {DIRECTIONS.map((item) => (
            <ToggleGroupItem key={item.value} value={item.value} className="px-3">
              {item.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {totals.current === 0 ? (
        <Empty>No message in the last 30 days{type || direction !== 'all' ? ' for this choice' : ''}.</Empty>
      ) : (
        <ChartContainer config={chartConfig} className="mt-4 aspect-auto h-64 w-full">
          <BarChart data={series} margin={{ left: 0, right: 8, top: 8 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
            <ChartTooltip cursor={{ fillOpacity: 0.4 }} content={<ChartTooltipContent />} />
            <Bar dataKey="messages" fill="var(--color-messages)" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ChartContainer>
      )}
    </section>
  )
}

const TREND_ICON = { up: ArrowUpRight, down: ArrowDownRight, flat: ArrowRight }

/**
 * "↗ up 12% on the 30 days before". Neutral by default (more messages is not
 * better or worse in itself); `good` colours it when the direction has a meaning.
 */
export function TrendNote({ trend, good, children }: { trend: Trend; good?: 'up' | 'down'; children: ReactNode }) {
  const Icon = TREND_ICON[trend]
  const tone = !good || trend === 'flat' ? 'text-ink-muted' : trend === good ? 'text-success' : 'text-destructive'
  return (
    <span className={cn('inline-flex items-center gap-0.5 font-medium', tone)}>
      <Icon className="size-3.5" aria-hidden />
      {children}
    </span>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-12 text-center text-body text-ink-muted">{children}</p>
}
