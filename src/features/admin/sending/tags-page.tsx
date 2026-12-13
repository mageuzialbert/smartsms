import { useState } from 'react'
import { Asterisk, CircleDashed, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { FormAlert, SelectField, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill } from '@/components/status-pill'
import { CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiList } from '@/lib/resource'

import { BUILT_IN_TAGS, TAG_TYPES, tagFor, type TemplateTagRow } from './api'

const getId = (row: TemplateTagRow) => row.uid
type Batch = { action: 'required' | 'optional' | 'destroy'; ids: string[] }

/** /admin/tags (Blade: admin/TemplateTags/index): extra contact fields messages can insert, e.g. {policy_number}. */
export function TemplateTagsPage() {
  const can = useCan()
  const list = useListState({ defaultSort: 'name', filterKeys: ['required'] })
  const query = useApiList<TemplateTagRow>('/admin/template-tags', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/template-tags/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/template-tags/${uid}`], ['admin'])
  const [editing, setEditing] = useState<TemplateTagRow | 'new' | null>(null)
  const canEdit = can('edit tags')

  const columns: ColumnDef<TemplateTagRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'tags' }),
    { id: 'name', header: 'Tag', enableSorting: true, cell: ({ row: { original } }) => <CellStack primary={original.name} secondary={<code>{`{${original.tag}}`}</code>} /> },
    { id: 'type', header: 'Type', enableSorting: true, cell: ({ row: { original } }) => <span className="text-body text-ink">{original.type}</span> },
    {
      id: 'required',
      header: 'Contacts',
      enableSorting: true,
      cell: ({ row: { original } }) => <StatusPill tone={original.required ? 'brand' : 'neutral'}>{original.required ? 'Required' : 'Optional'}</StatusPill>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.name}`}
          deleteAction={
            can('delete tags')
              ? {
                  title: `Delete ${original.name}?`,
                  description: `Messages that use {${original.tag}} will show it as plain text.`,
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

  const run = (action: Batch['action']) => (close?: () => void) => batch.mutate({ action, ids: selected }, toastHandlers(() => (clear(), close?.())))

  return (
    <>
      <PageHeader
        eyebrow="Sending"
        title="Template tags"
        description="Extra fields contacts can have. Messages insert them like the built-in ones, e.g. {first_name}."
        actions={
          can('create tags') && (
            <Button onClick={() => setEditing('new')}>
              <Plus />
              New tag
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
        emptyTitle={list.filtered ? 'No tag matches these filters.' : 'No template tag yet. Contacts have the built-in fields only.'}
        getRowId={getId}
        itemNoun="tags"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="tags" onClear={clear}>
              {canEdit && (
                <>
                  <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('required')()}>
                    <Asterisk />
                    Required
                  </Button>
                  <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('optional')()}>
                    <CircleDashed />
                    Optional
                  </Button>
                </>
              )}
              {can('delete tags') && (
                <ConfirmButton title={`Delete ${plural(selected.length, 'tag')}?`} description="Messages that use them will show them as plain text." pending={batch.isPending} onConfirm={run('destroy')}>
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search tags"
              filters={[
                {
                  key: 'required',
                  label: 'Contacts',
                  allLabel: 'Required or optional',
                  options: [
                    { value: 'yes', label: 'Required' },
                    { value: 'no', label: 'Optional' },
                  ],
                },
              ]}
            />
          )
        }
      />
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-md">{editing && <TagForm key={editing === 'new' ? 'new' : editing.uid} row={editing} onDone={() => setEditing(null)} />}</DialogContent>
      </Dialog>
    </>
  )
}

interface Values {
  name: string
  type: string
  required: boolean
}

function TagForm({ row, onDone }: { row: TemplateTagRow | 'new'; onDone: () => void }) {
  const adding = row === 'new'
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Values) => (adding ? ['post', '/admin/template-tags', body] : ['patch', `/admin/template-tags/${row.uid}`, body]), ['admin'])
  const form = useForm<Values>({ defaultValues: adding ? { name: '', type: 'text', required: false } : { name: row.name, type: row.type, required: row.required } })
  const name = useWatch({ control: form.control, name: 'name' })
  const tag = adding ? tagFor(name) : row.tag

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    if (adding && BUILT_IN_TAGS.includes(tagFor(values.name))) {
      form.setError('name', { message: `{${tagFor(values.name)}} is already a tag messages can use.` })
      return
    }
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
        <DialogTitle>{adding ? 'New template tag' : `Edit ${row.name}`}</DialogTitle>
        <DialogDescription>{adding ? 'Contacts get a field for it; messages insert it with its tag.' : 'The tag itself stays the same, so messages using it keep working.'}</DialogDescription>
      </DialogHeader>
      <FormAlert message={formError} />
      <TextField control={form.control} name="name" label="Name" required maxLength={100} description={tag ? <>Messages use <code>{`{${tag}}`}</code></> : 'Letters, numbers and spaces.'} />
      <SelectField control={form.control} name="type" label="Type" required options={TAG_TYPES} description="How the contact form asks for it." />
      <SwitchField control={form.control} name="required" label="Required for contacts" />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" />}
          {adding ? 'Add tag' : 'Save changes'}
        </Button>
      </DialogFooter>
    </form>
  )
}
