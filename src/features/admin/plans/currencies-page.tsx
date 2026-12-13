import { useState } from 'react'
import { Loader2, Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { FormAlert, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { SwitchLabel } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import { formatPrice, type CurrencyRow } from '../api'

const getId = (row: CurrencyRow) => row.uid
type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

/** /admin/currencies (Blade: admin/currency/index): the currencies plans can be priced in. */
export function CurrenciesPage() {
  const can = useCan()
  const list = useListState({ defaultSort: 'name', filterKeys: ['status'] })
  const query = useApiList<CurrencyRow>('/admin/currencies', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/currencies/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/currencies/${uid}`], ['admin'])
  const [editing, setEditing] = useState<CurrencyRow | 'new' | null>(null)
  const canEdit = can('edit currencies')

  const columns: ColumnDef<CurrencyRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'currencies' }),
    {
      id: 'name',
      header: 'Currency',
      enableSorting: true,
      cell: ({ row: { original } }) => <CellStack primary={original.name} secondary={original.code} />,
    },
    {
      id: 'format',
      header: 'Shown as',
      cell: ({ row: { original } }) => <span className="text-body text-ink tabular-nums">{original.example}</span>,
    },
    {
      id: 'plans',
      header: 'Plans',
      meta: { className: 'text-right' },
      cell: ({ row: { original } }) => <span className={original.plans ? 'text-body text-ink tabular-nums' : CELL_MUTED}>{formatNumber(original.plans)}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2">
          {canEdit && (
            <Switch
              checked={original.status}
              disabled={batch.isPending}
              aria-label={`${original.name} can be used`}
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
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.name}`}
          deleteAction={
            can('delete currencies')
              ? {
                  title: `Delete ${original.name}?`,
                  description: original.plans > 0 ? `${plural(original.plans, 'plan')} ${original.plans === 1 ? 'is' : 'are'} priced in it: move them first.` : 'It can no longer be chosen for plans.',
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {canEdit && (
            <RowActionsItem icon={Pencil} onSelect={() => setEditing(original)}>
              Edit
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) =>
    batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <>
      <PageHeader
        eyebrow="Plans"
        title="Currencies"
        actions={
          can('create currencies') && (
            <Button onClick={() => setEditing('new')}>
              <Plus />
              New currency
            </Button>
          )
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
        emptyTitle={list.filtered ? 'No currency matches these filters.' : 'No currency yet.'}
        getRowId={getId}
        itemNoun="currencies"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="currencies" onClear={clear}>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('enable')()}>
                <Power />
                Turn on
              </Button>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('disable')()}>
                <PowerOff />
                Turn off
              </Button>
              {can('delete currencies') && (
                <ConfirmButton
                  title={`Delete ${plural(selected.length, 'currency', 'currencies')}?`}
                  description="Currencies plans are priced in are skipped."
                  pending={batch.isPending}
                  onConfirm={run('destroy')}
                >
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search by name or code"
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  allLabel: 'Any status',
                  options: [
                    { value: 'active', label: 'On' },
                    { value: 'inactive', label: 'Off' },
                  ],
                },
              ]}
            />
          )
        }
      />
      <CurrencyDialog row={editing} onClose={() => setEditing(null)} />
    </>
  )
}

interface Values {
  name: string
  code: string
  format: string
}

function CurrencyDialog({ row, onClose }: { row: CurrencyRow | 'new' | null; onClose: () => void }) {
  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">{row && <CurrencyForm key={row === 'new' ? 'new' : row.uid} row={row} onDone={onClose} />}</DialogContent>
    </Dialog>
  )
}

function CurrencyForm({ row, onDone }: { row: CurrencyRow | 'new'; onDone: () => void }) {
  const adding = row === 'new'
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Values) => (adding ? ['post', '/admin/currencies', body] : ['patch', `/admin/currencies/${row.uid}`, body]), ['admin'])
  const form = useForm<Values>({ defaultValues: adding ? { name: '', code: '', format: '{PRICE}' } : { name: row.name, code: row.code, format: row.format } })
  const format = useWatch({ control: form.control, name: 'format' })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        onDone()
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{adding ? 'New currency' : `Edit ${row.name}`}</DialogTitle>
        <DialogDescription>Plans priced in it show amounts in this format.</DialogDescription>
      </DialogHeader>
      <FormAlert message={formError} />
      <TextField control={form.control} name="name" label="Name" required />
      <TextField control={form.control} name="code" label="Code" required maxLength={3} description="Three letters, e.g. TZS." />
      <TextField
        control={form.control}
        name="format"
        label="Format"
        required
        description={format.includes('{PRICE}') ? `Shown as ${formatPrice(format, 1234.5)}` : 'Write {PRICE} where the amount goes, e.g. TZS{PRICE}.'}
      />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {adding ? 'Add currency' : 'Save changes'}
        </Button>
      </DialogFooter>
    </form>
  )
}
