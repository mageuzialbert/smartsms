import { useState } from 'react'
import { Coins } from 'lucide-react'
import { Link, useNavigate } from 'react-router'

import { FormSection } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatNumber } from '@/lib/format'
import { useApiGet } from '@/lib/resource'
import { cn } from '@/lib/utils'

import { checkoutPath, tierFor, unitsFor, type TopUp } from './api'

/** /top-up: buy more SMS units at the plan's price per unit (Blade: customer/Accounts/top_up). */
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
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const amount = Number(text.replace(/,/g, ''))
  const units = unitsFor(topUp.tiers, amount)
  const tier = tierFor(topUp.tiers, amount)
  const money = (value: number) => `${topUp.currency} ${formatNumber(value)}`.trim()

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
      <FormSection
        title="How much?"
        icon={Coins}
        description={topUp.balance === null ? 'Your plan has unlimited units.' : `You have ${formatNumber(topUp.balance)} units now.`}
      >
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (units) navigate(checkoutPath('top-up', undefined, amount))
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="top-up-amount" className="text-body font-semibold text-ink">
              Amount{topUp.currency && ` (${topUp.currency})`}
            </Label>
            <Input
              id="top-up-amount"
              inputMode="decimal"
              autoComplete="off"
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
                  ? `${formatNumber(units)} units at ${money(tier!.per_unit)} each.`
                  : 'This amount is outside the price list.'}
            </p>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={!units} className="min-w-40">
              Continue to payment
            </Button>
          </div>
        </form>
      </FormSection>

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
