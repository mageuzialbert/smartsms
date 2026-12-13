import { useState } from 'react'
import { Loader2, Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { FormAlert, type FieldOption } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { SearchCheckListField } from '@/components/form/search-check-list'
import { ListToolbar } from '@/components/list-toolbar'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { SwitchLabel } from '@/components/status-pill'
import { CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiList } from '@/lib/resource'

import { BILLING_CHANNELS, billingInput, type BillingRow } from './api'
import { UnitCostGrid } from './shared'

const getId = (row: BillingRow) => row.uid
type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

/** What messages through one server cost per country (gateway-wise billing; Blade: admin/SendingServer/billing). */
export function ServerBillingTab({ uid }: { uid: string }) {
  const path = `/admin/sending-servers/${uid}/billing`
  const list = useListState({ defaultSort: 'country', filterKeys: [] })
  const query = useApiList<BillingRow>(path, list.params)
  const rows = query.data?.data
  const meta = query.data?.meta as ({ enabled?: boolean; countries?: FieldOption[] } & object) | undefined
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', `${path}/batch`, input], ['admin'])
  const [editing, setEditing] = useState<BillingRow | 'new' | null>(null)

  const columns: ColumnDef<BillingRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.country, selected, onChange: setSelected, noun: 'countries' }),
    {
      id: 'country',
      header: 'Country',
      enableSorting: true,
      cell: ({ row: { original } }) => <CellStack primary={original.country} secondary={`${original.iso_code} · +${original.country_code}`} />,
    },
    ...BILLING_CHANNELS.map(
      (channel): ColumnDef<BillingRow> => ({
        id: channel.key,
        header: channel.label,
        meta: { className: 'text-right' },
        cell: ({ row: { original } }) => (
          <CellStack
            className="items-end"
            primary={<span className="tabular-nums">{original.options[`${channel.key}_sms`] ?? 0}</span>}
            secondary={<span className="tabular-nums">in {original.options[`receive_${channel.key}_sms`] ?? 0}</span>}
          />
        ),
      }),
    ),
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2">
          <Switch
            checked={original.status}
            disabled={batch.isPending}
            aria-label={`${original.country} is priced`}
            onCheckedChange={(on) => batch.mutate({ action: on ? 'enable' : 'disable', ids: [original.uid] }, toastHandlers())}
          />
          <SwitchLabel on={original.status}>{original.status ? 'On' : 'Off'}</SwitchLabel>
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.country}`}
          deleteAction={{
            title: `Remove ${original.country}?`,
            description: 'Its prices on this server are deleted.',
            pending: batch.isPending,
            onConfirm: (close) => batch.mutate({ action: 'destroy', ids: [original.uid] }, toastHandlers(close)),
          }}
        >
          <RowActionsItem icon={Pencil} onSelect={() => setEditing(original)}>
            Edit prices
          </RowActionsItem>
        </RowActions>
      ),
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) => batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <>
      <DataTable
        columns={columns}
        rows={rows}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        {...list.table}
        emptyTitle={list.filtered ? 'No country matches.' : 'No country prices yet.'}
        emptyAction={
          <Button size="sm" onClick={() => setEditing('new')}>
            <Plus />
            Add countries
          </Button>
        }
        getRowId={getId}
        itemNoun="countries"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="countries" onClear={clear}>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('enable')()}>
                <Power />
                Turn on
              </Button>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('disable')()}>
                <PowerOff />
                Turn off
              </Button>
              <ConfirmButton title={`Remove ${plural(selected.length, 'country', 'countries')}?`} description="Their prices on this server are deleted." pending={batch.isPending} onConfirm={run('destroy')}>
                <Trash2 />
                Remove
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search by country"
              actions={
                <Button size="sm" onClick={() => setEditing('new')}>
                  <Plus />
                  Add countries
                </Button>
              }
            />
          )
        }
      />
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-3xl">
          {editing && <PricesForm key={editing === 'new' ? 'new' : editing.uid} path={path} row={editing} countries={meta?.countries ?? []} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </>
  )
}

interface PriceValues {
  country_mode: 'all' | 'some'
  countries: string[]
  options: Record<string, string>
}

function PricesForm({ path, row, countries, onDone }: { path: string; row: BillingRow | 'new'; countries: FieldOption[]; onDone: () => void }) {
  const adding = row === 'new'
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Record<string, unknown>) => (adding ? ['post', path, body] : ['patch', `${path}/${row.uid}`, body]), ['admin'])
  const form = useForm<PriceValues>({
    defaultValues: {
      country_mode: 'some',
      countries: [],
      options: adding ? {} : Object.fromEntries(Object.entries(row.options).map(([key, value]) => [key, value ? String(value) : ''])),
    },
  })
  const mode = useWatch({ control: form.control, name: 'country_mode' })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body: Record<string, unknown> = { options: billingInput(values.options) }
    if (adding) body.country = values.country_mode === 'all' ? 'all' : values.countries
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.skipped ? `${result.message} ${plural(result.skipped, 'country', 'countries')} already had prices.` : result.message)
        onDone()
      },
      onError: (error) => setFormError(applyServerErrors(form, error, (name) => (name === 'country' || name.startsWith('country.') ? 'countries' : name))),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{adding ? 'Add countries' : `Prices in ${row.country}`}</DialogTitle>
        <DialogDescription>Units charged per message sent and received through this server. Blank means free.</DialogDescription>
      </DialogHeader>
      <FormAlert message={formError} />
      {adding && (
        <>
          <Controller
            control={form.control}
            name="country_mode"
            render={({ field }) => (
              <RadioGroup value={field.value} onValueChange={field.onChange} className="flex flex-wrap gap-6">
                <Label className="flex items-center gap-2 font-medium">
                  <RadioGroupItem value="some" /> Some countries
                </Label>
                <Label className="flex items-center gap-2 font-medium">
                  <RadioGroupItem value="all" /> All active countries
                </Label>
              </RadioGroup>
            )}
          />
          {mode === 'some' && <SearchCheckListField control={form.control} name="countries" label="Countries" required options={countries} noun="countries" />}
        </>
      )}
      <UnitCostGrid control={form.control} prefix="options" />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {adding ? 'Add countries' : 'Save prices'}
        </Button>
      </DialogFooter>
    </form>
  )
}
