import { useState, type FormEvent } from 'react'
import { Ban, Check, History, Loader2, Plus, Trash2, X } from 'lucide-react'
import { Link } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { errorMessage } from '@/lib/api'
import { formatDate, formatEndDate, formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import { SUBSCRIPTION_STATUS, type SubscriptionRow } from '../api'

const getId = (row: SubscriptionRow) => row.uid
const STATUS_FILTER = Object.entries(SUBSCRIPTION_STATUS).map(([value, item]) => ({ value, label: item.label }))
type Batch = { action: 'cancel' | 'destroy'; ids: string[] }
type Meta = { stats?: { total: number; active: number; pending: number } }

export function StatusCell({ status }: { status: string }) {
  const item = SUBSCRIPTION_STATUS[status] ?? { label: status, tone: 'neutral' as const }
  return <StatusPill tone={item.tone}>{item.label}</StatusPill>
}

/** /admin/subscriptions (Blade: admin/subscriptions/index): every customer's plan; approve offline payments, cancel or delete. */
export function SubscriptionsPage() {
  const can = useCan()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status', 'customer'] })
  const query = useApiList<SubscriptionRow>('/admin/subscriptions', list.params)
  const rows = query.data?.data
  const stats = (query.data?.meta as Meta | undefined)?.stats
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/subscriptions/batch', input], ['admin'])
  const approve = useApiAction((uid: string) => ['post', `/admin/subscriptions/${uid}/approve`], ['admin'])
  const cancel = useApiAction((uid: string) => ['post', `/admin/subscriptions/${uid}/cancel`], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/subscriptions/${uid}`], ['admin'])
  const [rejecting, setRejecting] = useState<SubscriptionRow | null>(null)
  const [cancelling, setCancelling] = useState<SubscriptionRow | null>(null)
  const manage = can('manage subscription')
  const canDelete = can('delete subscription')

  const columns: ColumnDef<SubscriptionRow>[] = [
    ...(manage || canDelete
      ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.customer?.name ?? row.uid, selected, onChange: setSelected, noun: 'subscriptions' })]
      : []),
    {
      id: 'customer',
      header: 'Customer',
      cell: ({ row: { original } }) =>
        original.customer ? (
          <Link to={`/admin/customers/${original.customer.uid}/show?tab=plan`} className="block hover:underline">
            <CellStack primary={original.customer.name} secondary={original.customer.email} />
          </Link>
        ) : (
          <span className={CELL_MUTED}>Deleted customer</span>
        ),
    },
    {
      id: 'plan',
      header: 'Plan',
      cell: ({ row: { original } }) => (original.plan ? <CellStack primary={original.plan.name} secondary={original.plan.price} /> : <span className={CELL_MUTED}>—</span>),
    },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => <StatusCell status={original.status} />,
    },
    {
      id: 'created_at',
      header: 'Started',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.started_at)}</span>,
    },
    {
      id: 'ends_at',
      header: 'Ends',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatEndDate(original.ends_at)}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => {
        const pending = original.status === 'pending'
        return (
          <span className="flex items-center justify-end gap-1">
            {manage && pending && (
              <Button size="sm" variant="outline" disabled={approve.isPending} onClick={() => approve.mutate(original.uid, toastHandlers())}>
                <Check />
                Approve
              </Button>
            )}
            <RowActions
              label={`Actions for ${original.customer?.name ?? 'subscription'}`}
              deleteAction={
                canDelete
                  ? {
                      title: 'Delete this subscription?',
                      description: 'Its history and payments are deleted too. The customer keeps their units.',
                      pending: remove.isPending,
                      onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                    }
                  : undefined
              }
            >
              <RowActionsItem icon={History} to={`/admin/subscriptions/${original.uid}/logs`}>
                History
              </RowActionsItem>
              {manage && pending && (
                <RowActionsItem icon={X} onSelect={() => setRejecting(original)}>
                  Reject
                </RowActionsItem>
              )}
              {manage && original.status !== 'ended' && (
                <RowActionsItem icon={Ban} onSelect={() => setCancelling(original)}>
                  Cancel
                </RowActionsItem>
              )}
            </RowActions>
          </span>
        )
      },
    },
  ]

  const run = (action: Batch['action']) => (close?: () => void) =>
    batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <>
      <PageHeader
        eyebrow="Customers"
        title="Subscriptions"
        description={
          stats && (
            <span className="tabular-nums">
              {formatNumber(stats.active)} active of {formatNumber(stats.total)}
              {stats.pending > 0 && (
                <>
                  {' · '}
                  <button type="button" className="font-semibold text-warning underline" onClick={() => list.setFilter('status', 'pending')}>
                    {plural(stats.pending, 'payment')} to approve
                  </button>
                </>
              )}
            </span>
          )
        }
        actions={
          can('new subscription') && (
            <Button asChild>
              <Link to="/admin/subscriptions/create">
                <Plus />
                Assign a plan
              </Link>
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
        emptyTitle={list.filtered ? 'No subscription matches these filters.' : 'No subscription yet.'}
        emptyAction={
          list.filtered ? (
            <Button variant="outline" size="sm" onClick={list.clearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
        getRowId={getId}
        itemNoun="subscriptions"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="subscriptions" onClear={clear}>
              {manage && (
                <ConfirmButton
                  title={`Cancel ${plural(selected.length, 'subscription')}?`}
                  description="The plans end now. The customers keep their units but cannot send until they have a plan again."
                  confirmLabel="Cancel them"
                  pending={batch.isPending}
                  onConfirm={run('cancel')}
                >
                  <Ban />
                  Cancel
                </ConfirmButton>
              )}
              {canDelete && (
                <ConfirmButton
                  title={`Delete ${plural(selected.length, 'subscription')}?`}
                  description="Their history and payments are deleted too. This cannot be undone."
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
              placeholder="Search by customer, email or plan"
              filters={[{ key: 'status', label: 'Status', allLabel: 'Any status', options: STATUS_FILTER }]}
            />
          )
        }
      />
      <RejectDialog row={rejecting} onClose={() => setRejecting(null)} />
      <ConfirmCancel row={cancelling} pending={cancel.isPending} onClose={() => setCancelling(null)} onConfirm={(uid, close) => cancel.mutate(uid, toastHandlers(close))} />
    </>
  )
}

function ConfirmCancel({
  row,
  pending,
  onClose,
  onConfirm,
}: {
  row: SubscriptionRow | null
  pending: boolean
  onClose: () => void
  onConfirm: (uid: string, close: () => void) => void
}) {
  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel {row?.customer?.name ?? 'this'}’s plan?</DialogTitle>
          <DialogDescription>The plan ends now. They keep their units but cannot send until they have a plan again.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Keep it
          </Button>
          <Button variant="destructive" disabled={pending} onClick={() => row && onConfirm(row.uid, onClose)}>
            {pending && <Loader2 className="animate-spin" />}
            Cancel the plan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RejectDialog({ row, onClose }: { row: SubscriptionRow | null; onClose: () => void }) {
  const reject = useApiAction((input: { uid: string; reason: string }) => ['post', `/admin/subscriptions/${input.uid}/reject`, { reason: input.reason }], ['admin'])
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setReason('')
    setError(null)
    onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!row) return
    if (!reason.trim()) {
      setError('Say why, so the customer knows what to do.')
      return
    }
    reject.mutate({ uid: row.uid, reason: reason.trim() }, { ...toastHandlers(close), onError: (failure) => setError(errorMessage(failure)) })
  }

  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Reject the payment?</DialogTitle>
            <DialogDescription>{row?.customer?.name ?? 'The customer'} is told why and the plan does not start.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="reject-reason" className="text-body font-semibold text-ink">
              Reason
            </Label>
            <Textarea id="reject-reason" value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={500} aria-invalid={!!error} />
            {error && <p className="text-meta font-medium text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={close}>
              Back
            </Button>
            <Button type="submit" variant="destructive" disabled={reject.isPending}>
              {reject.isPending && <Loader2 className="animate-spin" />}
              Reject
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
