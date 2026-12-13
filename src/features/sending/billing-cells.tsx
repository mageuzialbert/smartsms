import { StatusPill } from '@/components/status-pill'
import { CellStack } from '@/components/table-cells'

import { CAPABILITY_LABELS, type Billing } from './api'

/** Price with its renewal period under it. */
export function PriceCell({ item }: { item: Billing }) {
  return <CellStack primary={item.price_label} secondary={item.period} />
}

/** What a number can be used for: SMS, Voice… */
export function Capabilities({ list }: { list: string[] }) {
  if (list.length === 0) return <span className="text-ink-soft">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {list.map((item) => (
        <StatusPill key={item} tone="info" size="sm">
          {CAPABILITY_LABELS[item] ?? item}
        </StatusPill>
      ))}
    </div>
  )
}
