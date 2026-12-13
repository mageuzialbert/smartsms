import { useState } from 'react'
import { Ban, CheckCircle2, FileText, Pencil, Plus, Power, PowerOff, ShieldCheck, Trash2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ComboboxField, FormActions, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { StatusPill, SwitchLabel } from '@/components/status-pill'
import { CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { MessageField } from '@/features/sending/message-field'
import { TEMPLATE_APPROVAL } from '@/features/sending/statuses'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'

import { DLT_CATEGORIES, type AdminTemplateRow, type SendingOptions } from './api'
import { OwnerCell, QueryPanel } from './shared'

const getId = (row: AdminTemplateRow) => row.uid
type Batch = { action: 'enable' | 'disable' | 'approve' | 'destroy'; ids: string[] }

/** Contact fields every message can use, then the admin's own template tags. */
const CONTACT_TAGS = ['PHONE', 'FIRST_NAME', 'LAST_NAME', 'EMAIL', 'USERNAME', 'COMPANY', 'ADDRESS']

function Approval({ value }: { value: string }) {
  const meta = TEMPLATE_APPROVAL[value] ?? { tone: 'neutral' as const, label: value }
  return <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
}

/** /admin/templates (Blade: admin/Templates/index): customers' SMS templates and their DLT approval. */
export function AdminTemplatesPage() {
  const can = useCan()
  const navigate = useNavigate()
  const list = useListState({ defaultSort: '-created_at', filterKeys: ['approved', 'status'] })
  const query = useApiList<AdminTemplateRow>('/admin/templates', list.params)
  const rows = query.data?.data
  const inReview = (query.data?.meta as { in_review?: number } | undefined)?.in_review ?? 0
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((input: Batch) => ['post', '/admin/templates/batch', input], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/templates/${uid}`], ['admin'])
  const canEdit = can('edit templates')

  const columns: ColumnDef<AdminTemplateRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'templates' }),
    {
      id: 'name',
      header: 'Template',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <CellStack primary={original.name} secondary={<span className="line-clamp-1 max-w-80">{original.message}</span>} />
      ),
    },
    { id: 'customer', header: 'Customer', cell: ({ row: { original } }) => <OwnerCell owner={original.customer} empty="—" /> },
    {
      id: 'dlt',
      header: 'DLT',
      cell: ({ row: { original } }) =>
        original.dlt_template_id ? (
          <CellStack primary={original.dlt_template_id} secondary={[DLT_CATEGORIES.find((item) => item.value === original.dlt_category)?.label, original.sender_id].filter(Boolean).join(' · ')} />
        ) : (
          <span className="text-meta text-ink-muted">—</span>
        ),
    },
    { id: 'approved', header: 'Approval', enableSorting: true, cell: ({ row: { original } }) => <Approval value={original.approved} /> },
    {
      id: 'status',
      header: 'Usable',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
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
            can('delete templates')
              ? {
                  title: `Delete ${original.name}?`,
                  description: `${original.customer?.name ?? 'The customer'} can no longer use it.`,
                  pending: remove.isPending,
                  onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
                }
              : undefined
          }
        >
          {canEdit && original.approved !== 'approved' && (
            <RowActionsItem icon={CheckCircle2} onSelect={() => batch.mutate({ action: 'approve', ids: [original.uid] }, toastHandlers())}>
              Approve
            </RowActionsItem>
          )}
          {canEdit && (
            <RowActionsItem icon={Pencil} to={`/admin/templates/${original.uid}/show`}>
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
        title="Templates"
        description="Customers’ message templates. Templates for India need a DLT template ID and approval."
        actions={
          can('create templates') && (
            <Button asChild>
              <Link to="/admin/templates/create">
                <Plus />
                Add template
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
        emptyTitle={list.filtered ? 'No template matches these filters.' : 'No template yet.'}
        getRowId={getId}
        itemNoun="templates"
        onRowClick={canEdit ? (row) => navigate(`/admin/templates/${row.uid}/show`) : undefined}
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="templates" onClear={clear}>
              {canEdit && (
                <>
                  <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('approve')()}>
                    <ShieldCheck />
                    Approve
                  </Button>
                  <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('enable')()}>
                    <Power />
                    Turn on
                  </Button>
                  <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => run('disable')()}>
                    <PowerOff />
                    Turn off
                  </Button>
                </>
              )}
              {can('delete templates') && (
                <ConfirmButton title={`Delete ${plural(selected.length, 'template')}?`} description="Their customers can no longer use them." pending={batch.isPending} onConfirm={run('destroy')}>
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search by name, text, DLT ID or customer"
              filters={[
                {
                  key: 'approved',
                  label: 'Approval',
                  allLabel: 'Any approval',
                  options: [
                    { value: 'in_review', label: `In review${inReview ? ` (${inReview})` : ''}` },
                    { value: 'approved', label: 'Approved' },
                    { value: 'block', label: 'Blocked' },
                  ],
                },
                {
                  key: 'status',
                  label: 'Usable',
                  allLabel: 'On or off',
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
    </>
  )
}

// ── Form ────────────────────────────────────────────────────────────────────

type Detail = AdminTemplateRow & {
  values: { user_id: string; name: string; message: string; is_dlt: boolean; dlt_template_id: string; dlt_category: string; sender_id: string; approved: string }
}

interface Values {
  user_id: string
  name: string
  message: string
  is_dlt: boolean
  dlt_template_id: string
  dlt_category: string
  sender_id: string
  approved: string
}

const APPROVALS = [
  { value: 'approved', label: 'Approved' },
  { value: 'in_review', label: 'In review' },
  { value: 'block', label: 'Blocked' },
]

/** /admin/templates/create (Blade: admin/Templates/create): a template for a customer; added approved. */
export function TemplateCreatePage() {
  const options = useApiGet<SendingOptions>('/admin/sending-options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Templates" title="Add a template" description="Added for a customer, already approved." />
      <QueryPanel query={options} />
      {options.data && <TemplateForm options={options.data} />}
    </>
  )
}

/** /admin/templates/:uid/show (Blade: admin/Templates/create, editing) */
export function TemplateEditPage() {
  const { uid = '' } = useParams()
  const item = useApiGet<Detail>(`/admin/templates/${uid}`)
  const options = useApiGet<SendingOptions>('/admin/sending-options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader
        eyebrow="Templates"
        title={item.data?.name ?? 'Template'}
        description={
          item.data && (
            <span className="inline-flex flex-wrap items-center gap-2">
              <Approval value={item.data.approved} />
              {item.data.customer?.name}
            </span>
          )
        }
      />
      <QueryPanel query={item.error ? item : options} />
      {item.data && options.data && <TemplateForm options={options.data} item={item.data} />}
    </>
  )
}

function TemplateForm({ options, item }: { options: SendingOptions; item?: Detail }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Record<string, unknown>) => (item ? ['patch', `/admin/templates/${item.uid}`, body] : ['post', '/admin/templates', body]), ['admin'])
  const form = useForm<Values>({
    defaultValues: {
      user_id: item?.values.user_id ?? '',
      name: item?.values.name ?? '',
      message: item?.values.message ?? '',
      is_dlt: item?.values.is_dlt ?? false,
      dlt_template_id: item?.values.dlt_template_id ?? '',
      dlt_category: item?.values.dlt_category || 'transactional',
      sender_id: item?.values.sender_id ?? '',
      approved: item?.values.approved || 'approved',
    },
  })
  const [customer, dlt] = useWatch({ control: form.control, name: ['user_id', 'is_dlt'] })
  // DLT templates name one of the customer's own approved sender IDs.
  const senderIds = options.sender_ids.filter((option) => option.user_id === customer)
  const tags = [...CONTACT_TAGS, ...options.template_tags.map((tag) => tag.value)]

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body: Record<string, unknown> = {
      user_id: values.user_id,
      name: values.name,
      message: values.message,
      is_dlt: options.dlt && values.is_dlt,
      dlt_template_id: values.is_dlt ? values.dlt_template_id : null,
      dlt_category: values.is_dlt ? values.dlt_category : null,
      sender_id: values.is_dlt ? values.sender_id || null : null,
    }
    if (item) body.approved = values.approved
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.message)
        if (item) form.reset(values)
        else navigate('/admin/templates')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      <FormSection title="Template" icon={FileText}>
        <div className="grid gap-4">
          <FormGrid columns={2}>
            <ComboboxField
              control={form.control}
              name="user_id"
              label="Customer"
              required
              options={options.customers}
              onValueChange={() => form.setValue('sender_id', '')}
            />
            <TextField control={form.control} name="name" label="Name" required />
            {item && <SelectField control={form.control} name="approved" label="Approval" required options={APPROVALS} description="Blocked turns the template off." />}
          </FormGrid>
          <MessageField control={form.control} name="message" required tags={tags} />
        </div>
      </FormSection>
      {(options.dlt || item?.values.is_dlt) && (
        <FormSection title="India DLT" icon={item?.values.approved === 'block' ? Ban : ShieldCheck} description="The template as registered on the DLT platform.">
          <div className="grid gap-4">
            <SwitchField control={form.control} name="is_dlt" label="DLT template" />
            {dlt && (
              <FormGrid columns={3}>
                <TextField control={form.control} name="dlt_template_id" label="DLT template ID" required />
                <SelectField control={form.control} name="dlt_category" label="Category" required options={DLT_CATEGORIES} />
                <SelectField
                  control={form.control}
                  name="sender_id"
                  label="Sender ID"
                  required
                  options={senderIds}
                  placeholder={customer ? (senderIds.length ? 'Choose…' : 'No active sender ID') : 'Choose a customer first'}
                  disabled={!customer || senderIds.length === 0}
                />
              </FormGrid>
            )}
          </div>
        </FormSection>
      )}
      <FormActions cancelTo="/admin/templates" submitting={save.isPending} submitLabel={item ? 'Save changes' : 'Add template'} />
    </form>
  )
}
