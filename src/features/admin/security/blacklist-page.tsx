import { useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { FormAlert, SelectField, TextareaField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DELIMITER_OPTIONS } from '@/features/contacts/api'
import { blacklistNumbers, type Delimiter } from '@/features/contacts/helpers'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import type { AdminBlacklistRow } from './api'

const getId = (row: AdminBlacklistRow) => row.uid
const OWNER_FILTER = {
  key: 'owner',
  label: 'List',
  allLabel: 'All lists',
  options: [
    { value: 'admins', label: 'Admin (all customers)' },
    { value: 'customers', label: "Customers' own" },
  ],
}

/** /admin/blacklists (Blade: admin/Blacklists/index): every blacklisted number, the admins' and each customer's. */
export function AdminBlacklistPage() {
  const can = useCan()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['owner'] })
  const query = useApiList<AdminBlacklistRow>('/admin/blacklists', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((ids: string[]) => ['post', '/admin/blacklists/batch', { action: 'destroy', ids }], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/blacklists/${uid}`], ['admin'])
  const [adding, setAdding] = useState(false)
  const canDelete = can('delete blacklist')

  const columns: ColumnDef<AdminBlacklistRow>[] = [
    ...(canDelete ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.number, selected, onChange: setSelected, noun: 'numbers' })] : []),
    {
      id: 'number',
      header: 'Number',
      enableSorting: true,
      cell: ({ row: { original } }) => <span className="font-medium text-ink tabular-nums">{original.number}</span>,
    },
    {
      id: 'list',
      header: 'List',
      cell: ({ row: { original } }) =>
        original.customer ? (
          <Link to={`/admin/customers/${original.customer.uid}/show`} className="hover:underline">
            <CellStack primary={original.customer.name} secondary={original.customer.email} />
          </Link>
        ) : (
          <StatusPill tone="brand">Admin · all customers</StatusPill>
        ),
    },
    {
      id: 'reason',
      meta: { wide: true },
      header: 'Reason',
      enableSorting: true,
      cell: ({ row: { original } }) => (original.reason ? <span className="text-body text-ink">{original.reason}</span> : <span className={CELL_MUTED}>None given</span>),
    },
    { id: 'created_at', header: 'Added', enableSorting: true, cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span> },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) =>
        canDelete && (
          <RowActions
            label={`Actions for ${original.number}`}
            deleteAction={{
              title: `Remove ${original.number} from the blacklist?`,
              description: original.customer
                ? `${original.customer.name} can message this number again; it is subscribed again in their groups.`
                : 'Customers can message this number again; it is subscribed again in their groups.',
              confirmLabel: 'Remove',
              pending: remove.isPending,
              onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
            }}
          />
        ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Security"
        title="Blacklist"
        description="Numbers that get no messages. Numbers you add apply to every customer; customers also keep their own lists."
        actions={
          <>
            <ExportButton path="/admin/blacklists/export" fileName="blacklist.xlsx" />
            {can('create blacklist') && (
              <Button onClick={() => setAdding(true)}>
                <Plus />
                Add numbers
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
        emptyTitle={list.filtered ? 'No number matches these filters.' : 'The blacklist is empty.'}
        getRowId={getId}
        itemNoun="numbers"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="numbers" onClear={clear}>
              <ConfirmButton
                title={`Remove ${plural(selected.length, 'number')} from the blacklist?`}
                description="They can get messages again and are subscribed again in the groups that had them."
                confirmLabel="Remove"
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate(selected, toastHandlers(() => (clear(), close())))}
              >
                <Trash2 />
                Remove
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search by number, reason or customer" filters={[OWNER_FILTER]} />
          )
        }
      />
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-lg">{adding && <AddNumbersForm onDone={() => setAdding(false)} />}</DialogContent>
      </Dialog>
    </>
  )
}

interface Values {
  numbers: string
  delimiter: Delimiter
  reason: string
}

function AddNumbersForm({ onDone }: { onDone: () => void }) {
  const [formError, setFormError] = useState<string | null>(null)
  const add = useApiAction((body: { numbers: string; delimiter: Delimiter; reason: string | null }) => ['post', '/admin/blacklists', body], ['admin'])
  const form = useForm<Values>({ defaultValues: { numbers: '', delimiter: 'new_line', reason: '' } })
  const [numbers, delimiter] = useWatch({ control: form.control, name: ['numbers', 'delimiter'] })
  const count = blacklistNumbers(numbers, delimiter).length

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    if (blacklistNumbers(values.numbers, values.delimiter).length === 0) {
      form.setError('numbers', { message: 'Enter at least one number, digits only.' })
      return
    }
    add.mutate(
      { numbers: values.numbers, delimiter: values.delimiter, reason: values.reason.trim() || null },
      {
        onSuccess: (result) => {
          toast.success(`${result.message} (${plural(result.count ?? 0, 'number')})`)
          onDone()
        },
        onError: (error) => setFormError(applyServerErrors(form, error)),
      },
    )
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Add numbers to the blacklist</DialogTitle>
        <DialogDescription>They get no messages from any customer and are unsubscribed from every group that has them.</DialogDescription>
      </DialogHeader>
      <FormAlert message={formError} />
      <SelectField control={form.control} name="delimiter" label="Numbers are separated by" options={DELIMITER_OPTIONS} />
      <TextareaField
        control={form.control}
        name="numbers"
        label="Numbers"
        required
        rows={6}
        placeholder={'255712345678\n255754000111'}
        description={`With country code, digits only. ${plural(count, 'valid number')} entered.`}
      />
      <TextField control={form.control} name="reason" label="Reason" maxLength={500} placeholder="e.g. Complaint to the regulator" description="Optional." />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={add.isPending}>
          {add.isPending && <Loader2 className="animate-spin" />}
          Add to blacklist
        </Button>
      </DialogFooter>
    </form>
  )
}
