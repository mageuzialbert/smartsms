import { useState } from 'react'
import { Coins } from 'lucide-react'
import { Link } from 'react-router'

import { FormSection } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatNumber } from '@/lib/format'
import { useApiGet } from '@/lib/resource'
import { cn } from '@/lib/utils'

import { tierFor, unitsFor, type TopUp } from './api'
import { MobilePayment } from './mobile-payment'

/**
 * /top-up: buy more SMS units on one page: the amount, then the mobile
 * number; the server works out the units and iPAB Pay sends the PIN prompt.
 */
export function TopUpPage() {
  const topUp = useApiGet<TopUp>('/top-up')

  return (
    <>
      <PageHeader eyebrow="Billing" title="Top up" />
      {topUp.isLoading && <PageSkeleton />}
      {topUp.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={topUp.error} onRetry={() => topUp.refetch()} />
        </div>
      )}
      {topUp.data && <TopUpForm topUp={topUp.data} />}
    </>
  )
}

function TopUpForm({ topUp }: { topUp: TopUp }) {
  const [text, setText] = useState('')
  const amount = Number(text.replace(/,/g, ''))
  const units = unitsFor(topUp.tiers, amount)
  const tier = tierFor(topUp.tiers, amount)
  const money = (value: number) => `${topUp.currency} ${formatNumber(value)}`.trim()
  const total = units ? amount + (amount * topUp.tax_rate) / 100 : 0

  if (!topUp.has_subscription) {
    return (
      <Alert className="rounded-xl">
        <AlertDescription>
          You need an active plan before you can top up.{' '}
          <Link to="/subscriptions" className="font-semibold underline">
            See plans
          </Link>
        </AlertDescription>
      </Alert>
    )
  }
  if (topUp.tiers.length === 0) {
    return (
      <Alert className="rounded-xl">
        <AlertDescription>Your plan does not sell extra units. Contact support or change plan.</AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
      <div className="min-w-0">
        <MobilePayment options={topUp} path="/checkout/top-up/pay" body={{ amount }} totalLabel={units ? money(total) : ''} back="/" disabled={!units}>
          <FormSection
            title="How much?"
            icon={Coins}
            description={topUp.balance === null ? 'Your plan has unlimited units.' : `You have ${formatNumber(topUp.balance)} units now.`}
          >
            <div className="grid gap-1.5">
              <Label htmlFor="top-up-amount" className="text-body font-semibold text-ink">
                Amount{topUp.currency && ` (${topUp.currency})`}
              </Label>
              <Input
                id="top-up-amount"
                inputMode="decimal"
                autoComplete="off"
                autoFocus
                value={text}
                onChange={(event) => setText(event.target.value)}
                aria-describedby="top-up-units"
                className="h-12 text-heading font-bold tabular-nums"
                placeholder="0"
              />
              <p id="top-up-units" aria-live="polite" className={cn('text-body', text && !units ? 'text-destructive' : 'text-ink-muted')}>
                {!text
                  ? `From ${money(topUp.tiers[0]!.from)} to ${money(topUp.tiers[topUp.tiers.length - 1]!.to)}.`
                  : units
                    ? `${formatNumber(units)} units at ${money(tier!.per_unit)} each.${topUp.tax_rate > 0 ? ` Plus ${topUp.tax_rate}% tax.` : ''}`
                    : 'This amount is outside the price list.'}
              </p>
            </div>
          </FormSection>
        </MobilePayment>
      </div>

      <section className="glass-panel h-fit rounded-xl p-5">
        <h2 className="text-title font-extrabold text-ink">Price per unit</h2>
        <Table className="mt-3">
          <TableHeader>
            <TableRow>
              <TableHead>When you pay</TableHead>
              <TableHead className="text-right">Per unit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {topUp.tiers.map((item) => (
              <TableRow key={`${item.from}-${item.to}`} className={cn(item === tier && 'bg-brand-soft')}>
                <TableCell className="tabular-nums">
                  {money(item.from)} – {money(item.to)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{money(item.per_unit)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  )
}
