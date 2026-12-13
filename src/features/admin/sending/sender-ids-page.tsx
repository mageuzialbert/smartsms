import { useState } from 'react'
import { Ban, CheckCircle2, CircleDollarSign, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { FormAlert } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { PageTabs } from '@/components/page-tabs'
import { RowActions, RowActionsItem, RowActionsSeparator } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PriceCell } from '@/features/sending/billing-cells'
import { SENDER_ID_STATUS } from '@/features/sending/statuses'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'

import { priceDefaults, priceInput, type AdminSenderIdRow, type SenderIdPlanRow, type SendingOptions } from './api'
import { OwnerCell, PriceFields } from './shared'

const getId = (row: { uid: string }) => row.uid

/** /admin/senderid (Blade: admin/SenderID/index and plan): customers' sender IDs, and what requesting one costs. */
export function AdminSenderIdsPage() {
  const can = useCan()
  return (
    <>
      <PageHeader
        eyebrow="Sending"
        title="Sender IDs"
        description="The names customers send from. New requests wait here for approval."
        actions={
          <>
            <ExportButton path="/admin/sender-ids/export" fileName="sender-ids.xlsx" />
            {can('create sender_id') && (
              <Button asChild>
                <Link to="/admin/senderid/create">
                  <Plus />
                  Add sender ID
                </Link>
              </Button>
            )}
          </>
        }
      />
      <PageTabs
        tabs={[
          { value: 'list', label: 'Sender IDs', content: <SenderIdList /> },
          { value: 'plans', label: 'Request prices', content: <PlanList /> },
        ]}
      />
    </>
  )
}

type Batch = { action: 'active' | 'block' | 'destroy'; ids: string[] }

function SenderIdList() {
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status'] })
  const query = useApiList<AdminSenderIdRow>('/admin/sender-ids', list.params)
  const rows = query.data?.data
  const pending = (query.data?.meta as { pending?: number } | undefined)?.pending ?? 0
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/sender-ids/batch', input], ['admin'])
  const status = useApiAction(({ uid, value }: { uid: string; value: string }) => ['patch', `/admin/sender-ids/${uid}/status`, { status: value }], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/sender-ids/${uid}`], ['admin'])
  const canEdit = can('edit sender_id')

  const columns: ColumnDef<AdminSenderIdRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.sender_id, selected, onChange: setSelected, noun: 'sender IDs' }),
    {
      id: 'sender_id',
      header: 'Sender ID',
      enableSorting: true,
      cell: ({ row: { original } }) => <CellStack primary={original.sender_id} secondary={original.entity_id ? `DLT entity ${original.entity_id}` : original.description} />,
    },
    { id: 'customer', header: 'Customer', cell: ({ row: { original } }) => <OwnerCell owner={original.customer} empty="—" /> },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => {
        const meta = SENDER_ID_STATUS[original.status] ?? { tone: 'neutral' as const, label: original.status }
        return <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
      },
    },
    { id: 'price', header: 'Price', enableSorting: true, cell: ({ row: { original } }) => <PriceCell item={original} /> },
    {
      id: 'validity_date',
      header: 'Valid until',
      enableSorting: true,
      cell: ({ row: { original } }) =>
        original.status === 'active' || original.status === 'expired' ? (
          <span className="text-body text-ink tabular-nums">{formatDate(original.validity_date)}</span>
        ) : (
          <span className={CELL_MUTED}>—</span>
        ),
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.sender_id}`}
          busy={status.isPending}
          deleteAction={
            can('delete sender_id')
              ? {
                  title: `Delete ${original.sender_id}?`,
                  description: `${original.customer?.name ?? 'The customer'} can no longer send from it. DLT templates using it lose their sender ID.`,
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {canEdit && original.status !== 'active' && (
            <RowActionsItem icon={CheckCircle2} onSelect={() => status.mutate({ uid: original.uid, value: 'active' }, toastHandlers())}>
              Approve
            </RowActionsItem>
          )}
          {canEdit && original.status === 'pending' && (
            <RowActionsItem icon={CircleDollarSign} onSelect={() => status.mutate({ uid: original.uid, value: 'payment_required' }, toastHandlers())}>
              Ask for payment
            </RowActionsItem>
          )}
          {canEdit && original.status !== 'block' && (
            <RowActionsItem icon={Ban} onSelect={() => status.mutate({ uid: original.uid, value: 'block' }, toastHandlers())}>
              Block
            </RowActionsItem>
          )}
          {canEdit && <RowActionsSeparator />}
          {canEdit && (
            <RowActionsItem icon={Pencil} to={`/admin/senderid/${original.uid}/show`}>
              Edit
            </RowActionsItem>
          )}
        </RowActions>
      ),
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) => batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <DataTable
      columns={columns}
      rows={rows}
      meta={query.data?.meta}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      error={query.error}
      onRetry={() => query.refetch()}
      {...list.table}
      emptyTitle={list.filtered ? 'No sender ID matches these filters.' : 'No sender ID yet.'}
      getRowId={getId}
      itemNoun="sender IDs"
      onRowClick={canEdit ? (row) => navigate(`/admin/senderid/${row.uid}/show`) : undefined}
      toolbar={
        selected.length > 0 ? (
          <BulkBar count={selected.length} noun="sender IDs" onClear={clear}>
            {canEdit && (
              <>
                <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('active')()}>
                  <CheckCircle2 />
                  Approve
                </Button>
                <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('block')()}>
                  <Ban />
                  Block
                </Button>
              </>
            )}
            {can('delete sender_id') && (
              <ConfirmButton title={`Delete ${plural(selected.length, 'sender ID')}?`} description="Customers can no longer send from them." pending={batch.isPending} onConfirm={run('destroy')}>
                <Trash2 />
                Delete
              </ConfirmButton>
            )}
          </BulkBar>
        ) : (
          <ListToolbar
            list={list}
            placeholder="Search by sender ID or customer"
            filters={[
              {
                key: 'status',
                label: 'Status',
                allLabel: 'Any status',
                options: [
                  { value: 'pending', label: `Pending${pending ? ` (${pending})` : ''}` },
                  { value: 'active', label: 'Active' },
                  { value: 'payment_required', label: 'Payment required' },
                  { value: 'expired', label: 'Expired' },
                  { value: 'block', label: 'Blocked' },
                ],
              },
            ]}
          />
        )
      }
    />
  )
}

// ── Request prices (sender ID plans) ────────────────────────────────────────

function PlanList() {
  const can = useCan()
  const list = useListState({ defaultSort: 'price', filterKeys: [] })
  const query = useApiList<SenderIdPlanRow>('/admin/sender-id-plans', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((ids: string[]) => ['post', '/admin/sender-id-plans/batch', { action: 'destroy', ids }], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/sender-id-plans/${uid}`], ['admin'])
  const [adding, setAdding] = useState(false)

  const columns: ColumnDef<SenderIdPlanRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.price_label, selected, onChange: setSelected, noun: 'prices' }),
    { id: 'price', header: 'Price', enableSorting: true, cell: ({ row: { original } }) => <PriceCell item={original} /> },
    { id: 'currency', header: 'Currency', cell: ({ row: { original } }) => <span className="text-body text-ink">{original.currency ?? '—'}</span> },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.price_label}`}
          deleteAction={
            can('delete sender_id')
              ? {
                  title: `Delete the ${original.price_label} price?`,
                  description: 'Customers can no longer pick it when requesting a sender ID.',
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        />
      ),
    },
  ]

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
        emptyTitle="No request price yet: customers request sender IDs for free."
        getRowId={getId}
        itemNoun="prices"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="prices" onClear={clear}>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'price')}?`}
                description="Customers can no longer pick them."
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate(selected, toastHandlers(() => (clear(), close())))}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
            </BulkBar>
          ) : (
            <div className="flex w-full items-center justify-between gap-3">
              <p className="text-meta text-ink-muted">Customers pick one of these when they request a sender ID.</p>
              {can('create sender_id') && (
                <Button size="sm" onClick={() => setAdding(true)}>
                  <Plus />
                  Add price
                </Button>
              )}
            </div>
          )
        }
      />
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-md">{adding && <PlanForm onDone={() => setAdding(false)} />}</DialogContent>
      </Dialog>
    </>
  )
}

function PlanForm({ onDone }: { onDone: () => void }) {
  const options = useApiGet<SendingOptions>('/admin/sending-options', undefined, { staleTime: 60_000 })
  if (!options.data) return <Loader2 className="mx-auto my-10 animate-spin text-ink-soft" />
  return <PlanFormBody options={options.data} onDone={onDone} />
}

function PlanFormBody({ options, onDone }: { options: SendingOptions; onDone: () => void }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: ReturnType<typeof priceInput>) => ['post', '/admin/sender-id-plans', body], ['admin'])
  const form = useForm({ defaultValues: priceDefaults(undefined, options) })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(priceInput(values), {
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
        <DialogTitle>New request price</DialogTitle>
        <DialogDescription>What a customer pays for a sender ID, and how often it renews.</DialogDescription>
      </DialogHeader>
      <FormAlert message={formError} />
      <PriceFields control={form.control} options={options} />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          Add price
        </Button>
      </DialogFooter>
    </form>
  )
}
