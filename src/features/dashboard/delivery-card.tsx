import { formatNumber } from '@/lib/format'

/**
 * Share of messages delivered, all time: delivered, still on the way (Enroute or
 * Accepted, the network has not reported yet) and not delivered (expired,
 * undelivered, rejected, skipped or failed).
 */
export function DeliveryCard({ title, delivered, inTransit, notDelivered }: { title: string; delivered: number; inTransit: number; notDelivered: number }) {
  const total = delivered + inTransit + notDelivered
  const share = (value: number) => (total ? `${(value / total) * 100}%` : '0')

  return (
    <section className="glass-panel grid content-start gap-3 rounded-xl p-5" aria-labelledby="delivery-heading">
      <h2 id="delivery-heading" className="text-meta font-medium text-ink-soft">
        {title}
      </h2>
      <p className="text-figure font-semibold text-brand-strong tabular-nums">
        {total ? `${Math.round((delivered / total) * 100)}%` : '—'}
        <span className="ml-1.5 text-body font-medium text-ink-soft">delivered</span>
      </p>
      <div
        className="flex h-2.5 overflow-hidden rounded-full bg-brand-100"
        role="img"
        aria-label={`${formatNumber(delivered)} delivered, ${formatNumber(inTransit)} on the way and ${formatNumber(notDelivered)} not delivered, of ${formatNumber(total)} messages`}
      >
        <div className="h-full bg-linear-to-r from-brand-strong to-[var(--chart-1)]" style={{ width: share(delivered) }} />
        <div className="h-full bg-[var(--chart-1)] opacity-35" style={{ width: share(inTransit) }} />
      </div>
      <ul className="grid gap-1 text-meta text-ink-muted tabular-nums">
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2 rounded-full bg-[var(--chart-1)]" />
          {formatNumber(delivered)} delivered
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2 rounded-full bg-[var(--chart-1)] opacity-35" />
          {formatNumber(inTransit)} on the way, not yet reported by the network
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2 rounded-full bg-ink-muted/25" />
          {formatNumber(notDelivered)} not delivered
        </li>
      </ul>
    </section>
  )
}
