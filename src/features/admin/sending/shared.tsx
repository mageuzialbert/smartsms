import { Loader2 } from 'lucide-react'
import { useWatch, type Control, type FieldValues, type Path } from 'react-hook-form'
import { Link } from 'react-router'

import { AmountField, SelectField, TextField } from '@/components/form/form-kit'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'

import { FREQUENCY_UNITS } from '../api'
import { BILLING_CHANNELS, STOCK_STATUS, type Owner, type SendingOptions } from './api'

/** Loading spinner or error for a page's main query; nothing once it has data. */
export function QueryPanel({ query }: { query: { isLoading: boolean; error: unknown; refetch: () => unknown } }) {
  if (query.isLoading) return <PageSkeleton />
  if (query.error)
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </div>
    )
  return null
}

export function SaveRow({ pending, disabled, label = 'Save changes' }: { pending: boolean; disabled?: boolean; label?: string }) {
  return (
    <div className="mt-6 flex justify-end">
      <Button type="submit" disabled={pending || disabled} className="min-w-32">
        {pending && <Loader2 className="animate-spin" />}
        {label}
      </Button>
    </div>
  )
}

/** The customer an item belongs to, linked to their page; "For sale" for the admin's own stock. */
export function OwnerCell({ owner, empty = 'For sale' }: { owner: Owner | null; empty?: string }) {
  if (!owner) return <span className={CELL_MUTED}>{empty}</span>
  return (
    <CellStack
      primary={
        <Link to={`/admin/customers/${owner.uid}/show`} className="hover:underline" onClick={(event) => event.stopPropagation()}>
          {owner.name}
        </Link>
      }
      secondary={owner.email}
    />
  )
}

interface PriceFieldNames {
  price: string
  currency_id: string
  billing_cycle: string
  frequency_amount: string
  frequency_unit: string
}

/** Price, currency and renewal of a sender ID, number or keyword; "Custom" asks for the period. */
export function PriceFields<T extends FieldValues & PriceFieldNames>({ control, options }: { control: Control<T>; options: SendingOptions }) {
  const cycle = useWatch({ control, name: 'billing_cycle' as Path<T> })
  return (
    <>
      <AmountField control={control} name={'price' as Path<T>} label="Price" required description="0 makes it free." />
      <SelectField control={control} name={'currency_id' as Path<T>} label="Currency" required options={options.currencies} />
      <SelectField control={control} name={'billing_cycle' as Path<T>} label="Renews" required options={options.billing_cycles} />
      {cycle === 'custom' && (
        <div className="grid grid-cols-2 gap-3">
          <TextField control={control} name={'frequency_amount' as Path<T>} label="Every" required inputMode="numeric" />
          <SelectField control={control} name={'frequency_unit' as Path<T>} label="Unit" required options={FREQUENCY_UNITS} />
        </div>
      )}
    </>
  )
}

/** Send and receive unit cost per channel; blank means free. */
export function UnitCostGrid<T extends FieldValues>({ control, prefix }: { control: Control<T>; prefix: string }) {
  return (
    <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {BILLING_CHANNELS.map((channel) => (
        <div key={channel.key} className="grid grid-cols-2 gap-2">
          <TextField control={control} name={`${prefix}.${channel.key}_sms` as never} label={`${channel.label} sent`} inputMode="decimal" placeholder="0" />
          <TextField control={control} name={`${prefix}.receive_${channel.key}_sms` as never} label="Received" inputMode="decimal" placeholder="0" />
        </div>
      ))}
    </div>
  )
}

/** For sale / assigned / expired. */
export function StockStatus({ status }: { status: string }) {
  const meta = STOCK_STATUS[status] ?? { tone: 'neutral' as const, label: status }
  return <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
}
