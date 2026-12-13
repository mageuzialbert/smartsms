import { useState, type FormEvent } from 'react'
import { Copy, Loader2, Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { fieldControl } from '@/components/form/form-kit'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill, SwitchLabel } from '@/components/status-pill'
import { CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { describeError, errorMessage } from '@/lib/api'
import { formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import { unitsLabel, type PlanRow } from '../api'

const getId = (row: PlanRow) => row.uid
type Batch = { action: 'enable' | 'disable' | 'destroy'; ids: string[] }

/** /admin/plans (Blade: admin/plans/index): the plans customers buy. */
export function PlansPage() {
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: 'price', filterKeys: ['status'] })
  const query = useApiList<PlanRow>('/admin/plans', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/plans/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/plans/${uid}`], ['admin'])
  const [copying, setCopying] = useState<PlanRow | null>(null)
  const canEdit = can('edit plans')

  const columns: ColumnDef<PlanRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'plans' }),
    {
      id: 'name',
      header: 'Plan',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <CellStack
          primary={
            <span className="flex items-center gap-1.5">
              {original.name}
              {original.is_popular && (
                <StatusPill size="sm" tone="brand">
                  Popular
                </StatusPill>
              )}
              {!original.show_in_customer && (
                <StatusPill size="sm" tone="neutral">
                  Hidden
                </StatusPill>
              )}
            </span>
          }
          secondary={`${formatNumber(original.countries)} ${original.countries === 1 ? 'country' : 'countries'}`}
        />
      ),
    },
    {
      id: 'price',
      header: 'Price',
      enableSorting: true,
      cell: ({ row: { original } }) => <CellStack primary={original.price_label} secondary={original.billing} />,
    },
    {
      id: 'sms_units',
      header: 'SMS units',
      meta: { className: 'text-right' },
      cell: ({ row: { original } }) => <span className="text-body text-ink tabular-nums">{unitsLabel(original.sms_units, formatNumber)}</span>,
    },
    {
      id: 'customers',
      header: 'Customers',
      meta: { className: 'text-right' },
      cell: ({ row: { original } }) => (
        <Link to={`/admin/subscriptions?search=${encodeURIComponent(original.name)}&status=active`} className="text-body text-ink tabular-nums hover:underline">
          {formatNumber(original.customers)}
        </Link>
      ),
    },
    {
      id: 'status',
      header: 'On sale',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2">
          <Switch
            checked={original.status}
            disabled={batch.isPending}
            aria-label={`${original.name} is on sale`}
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
          label={`Actions for ${original.name}`}
          deleteAction={
            can('delete plans')
              ? {
                  title: `Delete ${original.name}?`,
                  description:
                    original.customers > 0
                      ? `${plural(original.customers, 'customer')} ${original.customers === 1 ? 'is' : 'are'} on this plan: move them to another plan first.`
                      : 'Its country prices and old subscriptions are deleted too.',
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {canEdit && (
            <RowActionsItem icon={Pencil} to={`/admin/plans/${original.uid}/show`}>
              Edit
            </RowActionsItem>
          )}
          {can('create plans') && (
            <RowActionsItem icon={Copy} onSelect={() => setCopying(original)}>
              Copy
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
        title="Plans"
        actions={
          <>
            <ExportButton path="/admin/plans/export" fileName="plans.xlsx" />
            {can('create plans') && (
              <Button asChild>
                <Link to="/admin/plans/create">
                  <Plus />
                  New plan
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
        onRowClick={canEdit ? (row) => navigate(`/admin/plans/${row.uid}/show`) : undefined}
        emptyTitle={list.filtered ? 'No plan matches these filters.' : 'No plan yet.'}
        getRowId={getId}
        itemNoun="plans"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="plans" onClear={clear}>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('enable')()}>
                <Power />
                Put on sale
              </Button>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('disable')()}>
                <PowerOff />
                Take off sale
              </Button>
              {can('delete plans') && (
                <ConfirmButton
                  title={`Delete ${plural(selected.length, 'plan')}?`}
                  description="Plans customers are still on are skipped."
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
              placeholder="Search by name or price"
              filters={[
                {
                  key: 'status',
                  label: 'On sale',
                  allLabel: 'All plans',
                  options: [
                    { value: 'active', label: 'On sale' },
                    { value: 'inactive', label: 'Off sale' },
                  ],
                },
              ]}
            />
          )
        }
      />
      <CopyPlanDialog plan={copying} onClose={() => setCopying(null)} />
    </>
  )
}

function CopyPlanDialog({ plan, onClose }: { plan: PlanRow | null; onClose: () => void }) {
  const navigate = useNavigate()
  const copy = useApiAction<{ uid: string; name: string }, { uid: string }>((input) => ['post', `/admin/plans/${input.uid}/copy`, { name: input.name }], ['admin'])
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shownFor, setShownFor] = useState<string | null>(null)
  if (plan && shownFor !== plan.uid) {
    setShownFor(plan.uid)
    setName(`${plan.name} copy`)
    setError(null)
  }

  const close = () => {
    setShownFor(null)
    onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!plan) return
    if (!name.trim()) {
      setError('Give the new plan a name.')
      return
    }
    copy.mutate(
      { uid: plan.uid, name: name.trim() },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          close()
          if (result.data) navigate(`/admin/plans/${result.data.uid}/show`)
        },
        onError: (failure) => setError(describeError(failure).fieldErrors.name ?? errorMessage(failure)),
      },
    )
  }

  return (
    <Dialog open={plan !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Copy {plan?.name}</DialogTitle>
            <DialogDescription>The copy has the same prices, countries and features, and starts off sale.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="copy-name" className="text-body font-semibold text-ink">
              Name of the new plan
            </Label>
            <Input id="copy-name" value={name} onChange={(event) => setName(event.target.value)} className={fieldControl} aria-invalid={!!error} autoFocus />
            {error && <p className="text-meta font-medium text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={copy.isPending}>
              {copy.isPending && <Loader2 className="animate-spin" />}
              Copy plan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
