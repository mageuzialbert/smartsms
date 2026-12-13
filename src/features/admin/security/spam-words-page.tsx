import { useState } from 'react'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { FormAlert, TextareaField } from '@/components/form/form-kit'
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

import { spamWords, type SpamWordRow } from './api'

const getId = (row: SpamWordRow) => row.uid

/** /admin/spam-word (Blade: admin/SpamWord/index): words that stop a message, for customers whose plan does not allow spam messages. */
export function SpamWordsPage() {
  const can = useCan()
  const list = useListState({ defaultSort: 'word' })
  const query = useApiList<SpamWordRow>('/admin/spam-words', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((ids: string[]) => ['post', '/admin/spam-words/batch', { action: 'destroy', ids }], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/spam-words/${uid}`], ['admin'])
  const [adding, setAdding] = useState(false)
  const canDelete = can('delete spam_word')

  const columns: ColumnDef<SpamWordRow>[] = [
    ...(canDelete ? [selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.word, selected, onChange: setSelected, noun: 'words' })] : []),
    { id: 'word', header: 'Word or phrase', enableSorting: true, cell: ({ row: { original } }) => <span className="font-medium text-ink">{original.word}</span> },
    { id: 'created_at', header: 'Added', enableSorting: true, cell: ({ row: { original } }) => <span className={CELL_MUTED}>{formatDate(original.created_at)}</span> },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) =>
        canDelete && (
          <RowActions
            label={`Actions for ${original.word}`}
            deleteAction={{
              title: `Delete “${original.word}”?`,
              description: 'Messages with it can be sent again.',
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
        title="Spam words"
        description="Customers whose plan does not allow spam messages cannot send a message containing one of these. Matching ignores case."
        actions={
          <>
            <ExportButton path="/admin/spam-words/export" fileName="spam-words.xlsx" />
            {can('create spam_word') && (
              <Button onClick={() => setAdding(true)}>
                <Plus />
                Add words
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
        emptyTitle={list.filtered ? 'No word matches your search.' : 'No spam word yet.'}
        getRowId={getId}
        itemNoun="words"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="words" onClear={clear}>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'word')}?`}
                description="Messages with them can be sent again."
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate(selected, toastHandlers(() => (clear(), close())))}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search words" />
          )
        }
      />
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-md">{adding && <AddWordsForm onDone={() => setAdding(false)} />}</DialogContent>
      </Dialog>
    </>
  )
}

function AddWordsForm({ onDone }: { onDone: () => void }) {
  const [formError, setFormError] = useState<string | null>(null)
  const add = useApiAction((body: { words: string }) => ['post', '/admin/spam-words', body], ['admin'])
  const form = useForm<{ words: string }>({ defaultValues: { words: '' } })
  const words = spamWords(useWatch({ control: form.control, name: 'words' }))
  const tooLong = words.find((word) => word.length > 100)

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    if (spamWords(values.words).length === 0) {
      form.setError('words', { message: 'Enter at least one word.' })
      return
    }
    add.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.skipped ? `${plural(result.count ?? 0, 'word')} added; ${result.skipped} already on the list.` : `${plural(result.count ?? 0, 'word')} added.`)
        onDone()
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Add spam words</DialogTitle>
        <DialogDescription>One word or phrase per line. Ones already on the list are skipped.</DialogDescription>
      </DialogHeader>
      <FormAlert message={formError} />
      <TextareaField
        control={form.control}
        name="words"
        label="Words"
        required
        rows={6}
        placeholder={'free money\nwinner'}
        description={tooLong ? `“${tooLong.slice(0, 24)}…” is longer than 100 characters.` : `${plural(words.length, 'word')} entered.`}
      />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={add.isPending || !!tooLong}>
          {add.isPending && <Loader2 className="animate-spin" />}
          Add words
        </Button>
      </DialogFooter>
    </form>
  )
}
