import { useMemo, useState } from 'react'
import { Loader2, Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react'
import { useForm, useWatch, type Control } from 'react-hook-form'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { FormAlert, SelectField, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { SearchCheckListField } from '@/components/form/search-check-list'
import { ListToolbar } from '@/components/list-toolbar'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { SwitchLabel } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'

import { PRICE_CHANNELS, pricedChannels, type CoverageOptions, type CoverageRow, type PriceKey } from '../api'

const getId = (row: CoverageRow) => row.uid
type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

/**
 * Country prices and sending servers (Blade: the customer's "Pricing" tab
 * and a plan's coverage). `path` is the list's endpoint, e.g.
 * /admin/customers/{uid}/coverage; rows are added, edited and removed under it.
 */
export function CoverageEditor({
  path,
  canEdit,
  blocked,
  scope = 'customer',
}: {
  path: string
  canEdit: boolean
  blocked?: string | null
  /** A customer's own prices fall back to their plan's; a plan's are the only ones. */
  scope?: 'customer' | 'plan'
}) {
  const text = TEXT[scope]
  const list = useListState({ defaultSort: 'country', filterKeys: [] })
  const query = useApiList<CoverageRow>(path, list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', `${path}/batch`, input], ['admin'])
  const [editing, setEditing] = useState<CoverageRow | 'new' | null>(null)
  const editable = canEdit && !blocked

  const columns: ColumnDef<CoverageRow>[] = [
    ...(editable ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.country ?? row.uid, selected, onChange: setSelected, noun: 'countries' })] : []),
    {
      id: 'country',
      header: 'Country',
      cell: ({ row: { original } }) => <CellStack primary={original.country ?? 'Unknown country'} secondary={`+${original.country_code}`} />,
    },
    {
      id: 'prices',
      header: 'Units per message (send / receive)',
      cell: ({ row: { original } }) => {
        const channels = pricedChannels(original.prices)
        if (channels.length === 0) return <span className={CELL_MUTED}>No price set</span>
        return (
          <span className="flex flex-wrap gap-x-3 gap-y-1 text-meta text-ink tabular-nums">
            {channels.map((channel) => (
              <span key={channel.key}>
                <span className="text-ink-muted">{channel.label}</span> {original.prices[channel.key]} / {original.prices[channel.receive]}
              </span>
            ))}
          </span>
        )
      },
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2">
          {editable && (
            <Switch
              checked={original.status}
              disabled={batch.isPending}
              aria-label={`${original.country} is on`}
              onCheckedChange={(on) => batch.mutate({ action: on ? 'enable' : 'disable', ids: [original.uid] }, toastHandlers())}
            />
          )}
          <SwitchLabel on={original.status}>{original.status ? 'On' : 'Off'}</SwitchLabel>
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) =>
        editable ? (
          <RowActions
            label={`Actions for ${original.country}`}
            deleteAction={{
              title: `Remove ${original.country}?`,
              description: text.removeOne,
              pending: batch.isPending,
              onConfirm: (close) => batch.mutate({ action: 'destroy', ids: [original.uid] }, toastHandlers(close)),
            }}
          >
            <RowActionsItem icon={Pencil} onSelect={() => setEditing(original)}>
              Edit prices
            </RowActionsItem>
          </RowActions>
        ) : null,
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) =>
    batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <div className="grid gap-3">
      {blocked && <p className="rounded-xl border border-warning/25 bg-warning-soft px-4 py-3 text-body text-ink">{blocked}</p>}
      <DataTable
        columns={columns}
        rows={rows}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        {...list.table}
        emptyTitle={list.filtered ? 'No country matches.' : text.empty}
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
              <ConfirmButton
                title={`Remove ${plural(selected.length, 'country', 'countries')}?`}
                description={text.removeMany}
                pending={batch.isPending}
                onConfirm={run('destroy')}
              >
                <Trash2 />
                Remove
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search by country"
              actions={
                editable && (
                  <Button size="sm" onClick={() => setEditing('new')}>
                    <Plus />
                    Add countries
                  </Button>
                )
              }
            />
          )
        }
      />
      <CoverageDialog path={path} row={editing} scope={scope} onClose={() => setEditing(null)} />
    </div>
  )
}

const TEXT = {
  customer: {
    empty: 'No country price yet: the plan’s prices apply.',
    removeOne: 'Messages to this country fall back to the plan’s prices.',
    removeMany: 'Messages to these countries fall back to the plan’s prices.',
    dialog: 'Units taken for each message part. Leave a server on “Plan default” to use the plan’s server.',
    none: 'Plan default',
  },
  plan: {
    empty: 'No country yet: customers on this plan cannot send anywhere until you add one.',
    removeOne: 'Customers on this plan can no longer send to this country.',
    removeMany: 'Customers on this plan can no longer send to these countries.',
    dialog: 'Units taken for each message part, and the server that sends each kind of message.',
    none: 'No server',
  },
}

type Values = Record<PriceKey, string> & Record<string, unknown> & { all_countries: boolean; countries: string[] }

function CoverageDialog({ path, row, scope, onClose }: { path: string; row: CoverageRow | 'new' | null; scope: 'customer' | 'plan'; onClose: () => void }) {
  const options = useApiGet<CoverageOptions>(row ? '/admin/coverage-options' : null, undefined, { staleTime: 5 * 60_000 })
  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{row === 'new' ? 'Add countries' : `Prices for ${row?.country ?? ''}`}</DialogTitle>
          <DialogDescription>{TEXT[scope].dialog}</DialogDescription>
        </DialogHeader>
        {options.isLoading && (
          <div className="flex justify-center py-12">
            <Loader2 className="size-5 animate-spin text-ink-soft" />
          </div>
        )}
        {options.error && <FormAlert message="Could not load the countries and servers. Close and try again." />}
        {options.data && row && <CoverageForm key={row === 'new' ? 'new' : row.uid} path={path} row={row} options={options.data} noneLabel={TEXT[scope].none} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function CoverageForm({
  path,
  row,
  options,
  noneLabel,
  onDone,
}: {
  path: string
  row: CoverageRow | 'new'
  options: CoverageOptions
  noneLabel: string
  onDone: () => void
}) {
  const adding = row === 'new'
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Values) => (adding ? ['post', path, body] : ['put', `${path}/${row.uid}`, body]), ['admin'])
  const defaults = useMemo(() => {
    const values: Record<string, unknown> = { all_countries: false, countries: [] }
    for (const channel of PRICE_CHANNELS) {
      values[channel.key] = adding ? '' : row.prices[channel.key]
      values[channel.receive] = adding ? '' : row.prices[channel.receive]
    }
    for (const server of options.servers) values[server.key] = adding ? '' : (row.servers[server.key] ?? '')
    return values as Values
  }, [adding, row, options.servers])
  const form = useForm<Values>({ defaultValues: defaults })
  const allCountries = useWatch({ control: form.control, name: 'all_countries' })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body = { ...values }
    if (!adding) {
      delete (body as Partial<Values>).countries
      delete (body as Partial<Values>).all_countries
    }
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.skipped ? `${result.message} (${plural(result.skipped, 'country', 'countries')} already had prices)` : result.message)
        onDone()
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <FormAlert message={formError} />
      {adding && (
        <div className="grid gap-3">
          <SwitchField control={form.control} name="all_countries" label="Every country" description="Adds all active countries that have no price yet." />
          {!allCountries && (
            <SearchCheckListField control={form.control} name="countries" label="Countries" required options={options.countries} placeholder="Search countries" noun="countries" />
          )}
        </div>
      )}
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-body font-semibold text-ink">Units per message</legend>
        <div className="grid grid-cols-[minmax(0,6rem)_1fr_1fr] items-center gap-x-3 gap-y-2">
          <span />
          <span className="text-meta font-semibold text-ink-muted">Send</span>
          <span className="text-meta font-semibold text-ink-muted">Receive</span>
          {PRICE_CHANNELS.map((channel) => (
            <PriceRow key={channel.key} control={form.control} channel={channel} />
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-body font-semibold text-ink">Sending servers</legend>
        <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
          {options.servers.map((server) => (
            <SelectField key={server.key} control={form.control} name={server.key} label={server.label} options={server.options} noneLabel={noneLabel} />
          ))}
        </div>
      </fieldset>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending} className="min-w-32">
          {save.isPending && <Loader2 className="animate-spin" />}
          {adding ? 'Add' : 'Save changes'}
        </Button>
      </DialogFooter>
    </form>
  )
}

function PriceRow({ control, channel }: { control: Control<Values>; channel: (typeof PRICE_CHANNELS)[number] }) {
  return (
    <>
      <span className="text-body font-medium text-ink">{channel.label}</span>
      <TextField control={control} name={channel.key} label={`${channel.label} send`} inputMode="decimal" placeholder="0" className="[&_label]:sr-only" />
      <TextField control={control} name={channel.receive} label={`${channel.label} receive`} inputMode="decimal" placeholder="0" className="[&_label]:sr-only" />
    </>
  )
}
