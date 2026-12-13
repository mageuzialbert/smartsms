import { useState } from 'react'
import { Hash, Pencil, Plus, Trash2, Undo2 } from 'lucide-react'
import { Controller, useForm, useWatch, type Control } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { ComboboxField, FormActions, FormAlert, FormGrid, FormSection, RequiredMark, SelectField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'

import { CELL_MUTED } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Capabilities, PriceCell } from '@/features/sending/billing-cells'
import { CAPABILITY_LABELS } from '@/features/sending/api'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'

import { priceDefaults, priceInput, STOCK_FILTER, STOCK_STATUS, type AdminNumberRow, type PriceValues, type SendingOptions } from './api'
import { OwnerCell, PriceFields, QueryPanel, StockStatus } from './shared'

const getId = (row: AdminNumberRow) => row.uid
type Batch = { action: 'available' | 'destroy'; ids: string[] }

/** /admin/phone-numbers (Blade: admin/PhoneNumbers/index): numbers for sale and customers' numbers. */
export function AdminNumbersPage() {
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status'] })
  const query = useApiList<AdminNumberRow>('/admin/numbers', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/numbers/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/numbers/${uid}`], ['admin'])
  const canEdit = can('edit phone_numbers')

  const columns: ColumnDef<AdminNumberRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.number, selected, onChange: setSelected, noun: 'numbers' }),
    { id: 'number', header: 'Number', enableSorting: true, cell: ({ row: { original } }) => <span className="text-body font-bold text-ink tabular-nums">{original.number}</span> },
    { id: 'capabilities', header: 'Can do', cell: ({ row: { original } }) => <Capabilities list={original.capabilities} /> },
    { id: 'customer', header: 'Customer', cell: ({ row: { original } }) => <OwnerCell owner={original.customer} /> },
    { id: 'status', header: 'Status', enableSorting: true, cell: ({ row: { original } }) => <StockStatus status={original.status} /> },
    { id: 'price', header: 'Price', enableSorting: true, cell: ({ row: { original } }) => <PriceCell item={original} /> },
    {
      id: 'validity_date',
      header: 'Valid until',
      enableSorting: true,
      cell: ({ row: { original } }) =>
        original.status === 'available' ? <span className={CELL_MUTED}>—</span> : <span className="text-body text-ink tabular-nums">{formatDate(original.validity_date)}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.number}`}
          deleteAction={
            can('delete phone_numbers')
              ? {
                  title: `Delete ${original.number}?`,
                  description: original.customer ? `${original.customer.name} can no longer use it.` : 'It is taken off sale.',
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {canEdit && (
            <RowActionsItem icon={Pencil} to={`/admin/phone-numbers/${original.uid}/show`}>
              Edit
            </RowActionsItem>
          )}
          {canEdit && original.status !== 'available' && (
            <RowActionsItem icon={Undo2} onSelect={() => batch.mutate({ action: 'available', ids: [original.uid] }, toastHandlers())}>
              Take back and sell again
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) => batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <>
      <PageHeader
        eyebrow="Sending"
        title="Numbers"
        description="Phone numbers customers can buy to send from and receive replies on."
        actions={
          <>
            <ExportButton path="/admin/numbers/export" fileName="numbers.xlsx" />
            {can('create phone_numbers') && (
              <Button asChild>
                <Link to="/admin/phone-numbers/create">
                  <Plus />
                  Add number
                </Link>
              </Button>
            )}
          </>
        }
      />
      <DataTable
        columns={columns}
        rows={rows}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        {...list.table}
        emptyTitle={list.filtered ? 'No number matches these filters.' : 'No number yet.'}
        getRowId={getId}
        itemNoun="numbers"
        onRowClick={canEdit ? (row) => navigate(`/admin/phone-numbers/${row.uid}/show`) : undefined}
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="numbers" onClear={clear}>
              {canEdit && (
                <ConfirmButton title={`Put ${plural(selected.length, 'number')} back on sale?`} description="Their customers lose them." pending={batch.isPending} onConfirm={run('available')}>
                  <Undo2 />
                  Sell again
                </ConfirmButton>
              )}
              {can('delete phone_numbers') && (
                <ConfirmButton title={`Delete ${plural(selected.length, 'number')}?`} description="They are removed for good." pending={batch.isPending} onConfirm={run('destroy')}>
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search by number or customer" filters={[STOCK_FILTER]} />
          )
        }
      />
    </>
  )
}

// ── Form ────────────────────────────────────────────────────────────────────

type Detail = AdminNumberRow & { values: { number: string; status: string; user_id: string; capabilities: string[] } & PriceValues }

interface Values {
  number: string
  status: string
  user_id: string
  capabilities: string[]
  price: string
  currency_id: string
  billing_cycle: string
  frequency_amount: string
  frequency_unit: string
}

/** /admin/phone-numbers/create (Blade: admin/PhoneNumbers/create) */
export function NumberCreatePage() {
  const options = useApiGet<SendingOptions>('/admin/sending-options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Numbers" title="Add a number" />
      <QueryPanel query={options} />
      {options.data && <NumberForm options={options.data} />}
    </>
  )
}

/** /admin/phone-numbers/:uid/show (Blade: admin/PhoneNumbers/show) */
export function NumberEditPage() {
  const { uid = '' } = useParams()
  const item = useApiGet<Detail>(`/admin/numbers/${uid}`)
  const options = useApiGet<SendingOptions>('/admin/sending-options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader
        eyebrow="Numbers"
        title={item.data?.number ?? 'Number'}
        description={item.data && <StockStatus status={item.data.status} />}
      />
      <QueryPanel query={item.error ? item : options} />
      {item.data && options.data && <NumberForm options={options.data} item={item.data} />}
    </>
  )
}

const NUMBER_STATUSES = [
  { value: 'available', label: 'For sale' },
  { value: 'assigned', label: 'Assigned to a customer' },
]

function NumberForm({ options, item }: { options: SendingOptions; item?: Detail }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Record<string, unknown>) => (item ? ['patch', `/admin/numbers/${item.uid}`, body] : ['post', '/admin/numbers', body]), ['admin'])
  const form = useForm<Values>({
    defaultValues: {
      number: item?.values.number ?? '',
      status: item?.values.status ?? 'available',
      user_id: item?.values.user_id ?? '',
      capabilities: item?.values.capabilities ?? ['sms'],
      ...priceDefaults(item?.values, options),
    },
  })
  const status = useWatch({ control: form.control, name: 'status' })
  const statuses = item && !NUMBER_STATUSES.some((option) => option.value === item.values.status) ? [{ value: item.values.status, label: STOCK_STATUS[item.values.status]?.label ?? item.values.status }, ...NUMBER_STATUSES] : NUMBER_STATUSES

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(
      { number: values.number, status: values.status, user_id: values.status === 'available' ? null : values.user_id || null, capabilities: values.capabilities, ...priceInput(values) },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          if (item) form.reset(values)
          else navigate('/admin/phone-numbers')
        },
        onError: (error) => setFormError(applyServerErrors(form, error, (name) => (name.startsWith('capabilities.') ? 'capabilities' : name))),
      },
    )
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      <FormSection title="Number" icon={Hash}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="number" label="Phone number" required inputMode="tel" placeholder="255 700 000 000" description="With the country code; spaces and + are removed." />
          <SelectField control={form.control} name="status" label="Status" required options={statuses} />
          {status !== 'available' && <ComboboxField control={form.control} name="user_id" label="Customer" required options={options.customers} className="sm:col-span-2" />}
          <div className="sm:col-span-2">
            <CheckGroupField control={form.control} name="capabilities" label="Can be used for" options={Object.entries(CAPABILITY_LABELS).map(([value, label]) => ({ value, label }))} />
          </div>
        </FormGrid>
      </FormSection>
      <FormSection title="Price">
        <FormGrid columns={2}>
          <PriceFields control={form.control} options={options} />
        </FormGrid>
      </FormSection>
      <FormActions cancelTo="/admin/phone-numbers" submitting={save.isPending} submitLabel={item ? 'Save changes' : 'Add number'} />
    </form>
  )
}

/** Tick boxes in a row; the value is the list of ticked option values. */
function CheckGroupField({ control, name, label, options }: { control: Control<Values>; name: 'capabilities'; label: string; options: { value: string; label: string }[] }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-body font-semibold text-ink">
            {label}
            <RequiredMark />
          </legend>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {options.map((option) => {
              const checked = field.value.includes(option.value)
              return (
                <Label key={option.value} className="flex items-center gap-2 font-medium">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(on) => field.onChange(on ? [...field.value, option.value] : field.value.filter((item) => item !== option.value))}
                  />
                  {option.label}
                </Label>
              )
            })}
          </div>
          {fieldState.error?.message && <p className="text-meta font-medium text-destructive">{fieldState.error.message}</p>}
        </fieldset>
      )}
    />
  )
}
