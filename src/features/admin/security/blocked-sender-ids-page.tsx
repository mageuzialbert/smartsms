import { useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { FormAlert, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { CELL_MUTED } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import type { BlockedSenderIdRow } from './api'

const getId = (row: BlockedSenderIdRow) => row.uid

/** /admin/block-senderid (Blade: admin/BlockSenderID/index): sender IDs no campaign may use. */
export function BlockedSenderIdsPage() {
  const can = useCan()
  const list = useListState({ defaultSort: '-created_at' })
  const query = useApiList<BlockedSenderIdRow>('/admin/blocked-sender-ids', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((ids: string[]) => ['post', '/admin/blocked-sender-ids/batch', { action: 'destroy', ids }], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/blocked-sender-ids/${uid}`], ['admin'])
  const [adding, setAdding] = useState(false)
  const canDelete = can('delete block_senderid')

  const columns: ColumnDef<BlockedSenderIdRow>[] = [
    ...(canDelete ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.sender_id, selected, onChange: setSelected, noun: 'sender IDs' })] : []),
    { id: 'sender_id', header: 'Sender ID', enableSorting: true, cell: ({ row: { original } }) => <span className="font-medium text-ink">{original.sender_id}</span> },
    {
      id: 'reason',
      meta: { wide: true },
      header: 'Reason',
      enableSorting: true,
      cell: ({ row: { original } }) => (original.reason ? <span className="text-body text-ink">{original.reason}</span> : <span className={CELL_MUTED}>None given</span>),
    },
    { id: 'created_at', header: 'Blocked', enableSorting: true, cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span> },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) =>
        canDelete && (
          <RowActions
            label={`Actions for ${original.sender_id}`}
            deleteAction={{
              title: `Unblock ${original.sender_id}?`,
              description: 'Campaigns can use this sender ID again.',
              confirmLabel: 'Unblock',
              label: 'Unblock',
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
        title="Blocked sender IDs"
        description="Campaigns that use one of these sender IDs are refused, whoever sends them."
        actions={
          <>
            <ExportButton path="/admin/blocked-sender-ids/export" fileName="blocked-sender-ids.xlsx" />
            {can('create block_senderid') && (
              <Button onClick={() => setAdding(true)}>
                <Plus />
                Block a sender ID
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
        emptyTitle={list.filtered ? 'No sender ID matches your search.' : 'No sender ID is blocked.'}
        getRowId={getId}
        itemNoun="sender IDs"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="sender IDs" onClear={clear}>
              <ConfirmButton
                title={`Unblock ${plural(selected.length, 'sender ID')}?`}
                description="Campaigns can use them again."
                confirmLabel="Unblock"
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate(selected, toastHandlers(() => (clear(), close())))}
              >
                <Trash2 />
                Unblock
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search by sender ID or reason" />
          )
        }
      />
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-md">{adding && <BlockForm onDone={() => setAdding(false)} />}</DialogContent>
      </Dialog>
    </>
  )
}

interface Values {
  sender_id: string
  reason: string
}

function BlockForm({ onDone }: { onDone: () => void }) {
  const [formError, setFormError] = useState<string | null>(null)
  const block = useApiAction((body: { sender_id: string; reason: string | null }) => ['post', '/admin/blocked-sender-ids', body], ['admin'])
  const form = useForm<Values>({ defaultValues: { sender_id: '', reason: '' } })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    if (!values.sender_id.trim()) {
      form.setError('sender_id', { message: 'Enter the sender ID to block.' })
      return
    }
    block.mutate(
      { sender_id: values.sender_id.trim(), reason: values.reason.trim() || null },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          onDone()
        },
        onError: (error) => setFormError(applyServerErrors(form, error)),
      },
    )
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Block a sender ID</DialogTitle>
        <DialogDescription>Matched exactly as typed. Customers who own it keep it but cannot send with it.</DialogDescription>
      </DialogHeader>
      <FormAlert message={formError} />
      <TextField control={form.control} name="sender_id" label="Sender ID" required maxLength={191} placeholder="e.g. BANK-ALERT" />
      <TextField control={form.control} name="reason" label="Reason" maxLength={500} placeholder="e.g. Impersonates a bank" description="Optional." />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={block.isPending}>
          {block.isPending && <Loader2 className="animate-spin" />}
          Block
        </Button>
      </DialogFooter>
    </form>
  )
}
