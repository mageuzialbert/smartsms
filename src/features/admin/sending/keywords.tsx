import { useId, useState } from 'react'
import { ImageOff, KeyRound, MessageSquareReply, Pencil, Plus, Trash2, Undo2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ExportButton } from '@/components/export-button'
import { FileInput } from '@/components/form/file-input'
import { ComboboxField, FormActions, FormAlert, FormGrid, FormSection, SelectField, TextareaField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { CELL_MUTED, CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PriceCell } from '@/features/sending/billing-cells'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatDate, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { toFormData, useApiAction, useApiGet, useApiList } from '@/lib/resource'

import { priceDefaults, priceInput, STOCK_FILTER, STOCK_STATUS, type AdminKeywordRow, type PriceValues, type SendingOptions } from './api'
import { OwnerCell, PriceFields, QueryPanel, StockStatus } from './shared'

const getId = (row: AdminKeywordRow) => row.uid
type Batch = { action: 'available' | 'destroy'; ids: string[] }

/** /admin/keywords (Blade: admin/Keywords/index): keywords for sale and customers' keywords, with their auto-replies. */
export function AdminKeywordsPage() {
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['status'] })
  const query = useApiList<AdminKeywordRow>('/admin/keywords', list.params)
  const rows = query.data?.data
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/keywords/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/keywords/${uid}`], ['admin'])
  const canEdit = can('edit keywords')

  const columns: ColumnDef<AdminKeywordRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.keyword_name, selected, onChange: setSelected, noun: 'keywords' }),
    { id: 'keyword_name', header: 'Keyword', enableSorting: true, cell: ({ row: { original } }) => <CellStack primary={original.keyword_name} secondary={original.title} /> },
    {
      id: 'reply',
      meta: { wide: true },
      header: 'Auto-reply',
      cell: ({ row: { original } }) =>
        original.reply_text ? <span className="line-clamp-2 max-w-72 text-body text-ink">{original.reply_text}</span> : <span className={CELL_MUTED}>{original.reply_mms ? 'Picture' : original.reply_voice ? 'Voice' : '—'}</span>,
    },
    { id: 'customer', header: 'Customer', cell: ({ row: { original } }) => <OwnerCell owner={original.customer} /> },
    { id: 'status', header: 'Status', enableSorting: true, cell: ({ row: { original } }) => <StockStatus status={original.status} /> },
    { id: 'price', header: 'Price', enableSorting: true, cell: ({ row: { original } }) => <PriceCell item={original} /> },
    {
      id: 'validity_date',
      header: 'Valid until',
      enableSorting: true,
      cell: ({ row: { original } }) =>
        original.status === 'available' ? <span className={CELL_MUTED}>—</span> : <span className="text-body text-ink tabular-nums">{formatDate(original.validity_date)}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.keyword_name}`}
          deleteAction={
            can('delete keywords')
              ? {
                  title: `Delete ${original.keyword_name}?`,
                  description: 'Messages with this keyword no longer get the auto-reply.',
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {canEdit && (
            <RowActionsItem icon={Pencil} to={`/admin/keywords/${original.uid}/show`}>
              Edit
            </RowActionsItem>
          )}
          {canEdit && original.status !== 'available' && (
            <RowActionsItem icon={Undo2} onSelect={() => batch.mutate({ action: 'available', ids: [original.uid] }, toastHandlers())}>
              Take back and sell again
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
        title="Keywords"
        description="Words customers buy so incoming messages that start with them get an automatic reply."
        actions={
          <>
            <ExportButton path="/admin/keywords/export" fileName="keywords.xlsx" />
            {can('create keywords') && (
              <Button asChild>
                <Link to="/admin/keywords/create">
                  <Plus />
                  Add keyword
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
        emptyTitle={list.filtered ? 'No keyword matches these filters.' : 'No keyword yet.'}
        getRowId={getId}
        itemNoun="keywords"
        onRowClick={canEdit ? (row) => navigate(`/admin/keywords/${row.uid}/show`) : undefined}
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="keywords" onClear={clear}>
              {canEdit && (
                <ConfirmButton title={`Put ${plural(selected.length, 'keyword')} back on sale?`} description="Their customers lose them." pending={batch.isPending} onConfirm={run('available')}>
                  <Undo2 />
                  Sell again
                </ConfirmButton>
              )}
              {can('delete keywords') && (
                <ConfirmButton title={`Delete ${plural(selected.length, 'keyword')}?`} description="Their auto-replies stop." pending={batch.isPending} onConfirm={run('destroy')}>
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar list={list} placeholder="Search by keyword, title or customer" filters={[STOCK_FILTER]} />
          )
        }
      />
    </>
  )
}

// ── Form ────────────────────────────────────────────────────────────────────

type Detail = AdminKeywordRow & {
  values: { title: string; keyword_name: string; sender_id: string; reply_text: string; reply_voice: string; status: string; user_id: string } & PriceValues
}

interface Values {
  title: string
  keyword_name: string
  sender_id: string
  reply_text: string
  reply_voice: string
  status: string
  user_id: string
  price: string
  currency_id: string
  billing_cycle: string
  frequency_amount: string
  frequency_unit: string
}

/** /admin/keywords/create (Blade: admin/Keywords/create) */
export function KeywordCreatePage() {
  const options = useApiGet<SendingOptions>('/admin/sending-options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Keywords" title="Add a keyword" />
      <QueryPanel query={options} />
      {options.data && <KeywordForm options={options.data} />}
    </>
  )
}

/** /admin/keywords/:uid/show (Blade: admin/Keywords/create, editing) */
export function KeywordEditPage() {
  const { uid = '' } = useParams()
  const item = useApiGet<Detail>(`/admin/keywords/${uid}`)
  const options = useApiGet<SendingOptions>('/admin/sending-options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Keywords" title={item.data?.keyword_name ?? 'Keyword'} description={item.data && <StockStatus status={item.data.status} />} />
      <QueryPanel query={item.error ? item : options} />
      {item.data && options.data && <KeywordForm options={options.data} item={item.data} />}
    </>
  )
}

const KEYWORD_STATUSES = [
  { value: 'available', label: 'For sale' },
  { value: 'assigned', label: 'Assigned to a customer' },
]

function KeywordForm({ options, item }: { options: SendingOptions; item?: Detail }) {
  const navigate = useNavigate()
  const fileId = useId()
  const [formError, setFormError] = useState<string | null>(null)
  const [picture, setPicture] = useState<File | null>(null)
  const save = useApiAction((body: FormData) => ['post', item ? `/admin/keywords/${item.uid}` : '/admin/keywords', body], ['admin'])
  const dropPicture = useApiAction(() => ['delete', `/admin/keywords/${item?.uid}/mms`], ['admin'])
  const form = useForm<Values>({
    defaultValues: {
      title: item?.values.title ?? '',
      keyword_name: item?.values.keyword_name ?? '',
      sender_id: item?.values.sender_id ?? '',
      reply_text: item?.values.reply_text ?? '',
      reply_voice: item?.values.reply_voice ?? '',
      status: item?.values.status ?? 'available',
      user_id: item?.values.user_id ?? '',
      ...priceDefaults(item?.values, options),
    },
  })
  const status = useWatch({ control: form.control, name: 'status' })
  const statuses =
    item && !KEYWORD_STATUSES.some((option) => option.value === item.values.status)
      ? [{ value: item.values.status, label: STOCK_STATUS[item.values.status]?.label ?? item.values.status }, ...KEYWORD_STATUSES]
      : KEYWORD_STATUSES

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body = toFormData({
      title: values.title,
      keyword_name: values.keyword_name.trim(),
      sender_id: values.sender_id,
      reply_text: values.reply_text,
      reply_voice: values.reply_voice,
      status: values.status,
      user_id: values.status === 'available' ? '' : values.user_id,
      ...priceInput(values),
      reply_mms: picture ?? undefined,
    })
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.message)
        setPicture(null)
        if (item) form.reset(values)
        else navigate('/admin/keywords')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      <FormSection title="Keyword" icon={KeyRound}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="keyword_name" label="Keyword" required maxLength={50} description="The word an incoming message starts with." />
          <TextField control={form.control} name="title" label="Title" required description="For your own lists." />
          <TextField control={form.control} name="sender_id" label="Reply from" description="Sender ID or number the reply is sent from." />
          <SelectField control={form.control} name="status" label="Status" required options={statuses} />
          {status !== 'available' && <ComboboxField control={form.control} name="user_id" label="Customer" required options={options.customers} className="sm:col-span-2" />}
        </FormGrid>
      </FormSection>
      <FormSection title="Auto-reply" icon={MessageSquareReply} description="At least one of a text, voice or picture reply.">
        <div className="grid gap-4">
          <TextareaField control={form.control} name="reply_text" label="Text reply" rows={3} />
          <TextareaField control={form.control} name="reply_voice" label="Voice reply" rows={2} description="Read out when the reply goes as a voice call." />
          <div className="grid gap-1.5">
            <Label htmlFor={fileId} className="text-body font-semibold text-ink">
              Picture reply (MMS)
            </Label>
            {item?.reply_mms && !picture && (
              <div className="flex items-center gap-3">
                <a href={item.reply_mms} target="_blank" rel="noopener noreferrer">
                  <img src={item.reply_mms} alt="Current picture reply" className="size-16 rounded-lg border border-line object-cover" />
                </a>
                <ConfirmButton
                  title="Remove the picture reply?"
                  description="The keyword keeps its text and voice replies."
                  pending={dropPicture.isPending}
                  onConfirm={(close) => dropPicture.mutate(undefined, toastHandlers(close))}
                >
                  <ImageOff />
                  Remove picture
                </ConfirmButton>
              </div>
            )}
            <FileInput id={fileId} accept="image/*" file={picture} onChange={setPicture} />
            <p className="text-meta text-ink-soft">{item?.reply_mms ? 'Choose a picture to replace the current one.' : 'JPG, PNG or GIF, up to 5 MB.'}</p>
          </div>
        </div>
      </FormSection>
      <FormSection title="Price">
        <FormGrid columns={2}>
          <PriceFields control={form.control} options={options} />
        </FormGrid>
      </FormSection>
      <FormActions cancelTo="/admin/keywords" submitting={save.isPending} submitLabel={item ? 'Save changes' : 'Add keyword'} />
    </form>
  )
}
