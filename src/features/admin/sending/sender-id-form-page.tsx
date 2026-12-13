import { useState } from 'react'
import { FileText, Tag } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { ComboboxField, FormActions, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextareaField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { SearchCheckListField } from '@/components/form/search-check-list'
import { PageHeader } from '@/components/page-header'
import { StatusPill } from '@/components/status-pill'
import { SENDER_ID_STATUS } from '@/features/sending/statuses'
import { formatDate } from '@/lib/format'
import { useApiAction, useApiGet } from '@/lib/resource'

import { priceDefaults, priceInput, type AdminSenderIdRow, type PriceValues, type SendingOptions } from './api'
import { PriceFields, QueryPanel } from './shared'

type Detail = AdminSenderIdRow & {
  values: { sender_id: string; user_id: string; status: string; description: string; entity_id: string; is_dlt: boolean } & PriceValues
}

const STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'payment_required', label: 'Payment required' },
  { value: 'block', label: 'Blocked' },
]

/** /admin/senderid/create (Blade: admin/SenderID/create): give one or more customers a sender ID. */
export function SenderIdCreatePage() {
  const options = useApiGet<SendingOptions>('/admin/sending-options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Sender IDs" title="Add a sender ID" description="Each chosen customer gets their own copy, with this price and status." />
      <QueryPanel query={options} />
      {options.data && <SenderIdForm options={options.data} />}
    </>
  )
}

/** /admin/senderid/:uid/show (Blade: admin/SenderID/show): one customer's sender ID. */
export function SenderIdEditPage() {
  const { uid = '' } = useParams()
  const item = useApiGet<Detail>(`/admin/sender-ids/${uid}`)
  const options = useApiGet<SendingOptions>('/admin/sending-options', undefined, { staleTime: 60_000 })
  const data = item.data
  const status = data ? (SENDER_ID_STATUS[data.status] ?? { tone: 'neutral' as const, label: data.status }) : null

  return (
    <>
      <PageHeader
        eyebrow="Sender IDs"
        title={data?.sender_id ?? 'Sender ID'}
        description={
          data &&
          status && (
            <span className="inline-flex flex-wrap items-center gap-2">
              <StatusPill tone={status.tone}>{status.label}</StatusPill>
              {data.customer?.name}
              {data.validity_date && data.status === 'active' && ` · valid until ${formatDate(data.validity_date)}`}
            </span>
          )
        }
      />
      <QueryPanel query={item.error ? item : options} />
      {data && options.data && <SenderIdForm options={options.data} item={data} />}
    </>
  )
}

interface Values {
  sender_id: string
  customers: string[]
  user_id: string
  status: string
  price: string
  currency_id: string
  billing_cycle: string
  frequency_amount: string
  frequency_unit: string
  is_dlt: boolean
  entity_id: string
  description: string
}

function SenderIdForm({ options, item }: { options: SendingOptions; item?: Detail }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Record<string, unknown>) => (item ? ['patch', `/admin/sender-ids/${item.uid}`, body] : ['post', '/admin/sender-ids', body]), ['admin'])
  const form = useForm<Values>({
    defaultValues: {
      sender_id: item?.values.sender_id ?? '',
      customers: [],
      user_id: item?.values.user_id ?? '',
      status: item?.values.status ?? 'active',
      ...priceDefaults(item?.values, options),
      is_dlt: item?.values.is_dlt ?? false,
      entity_id: item?.values.entity_id ?? '',
      description: item?.values.description ?? '',
    },
  })
  const dlt = useWatch({ control: form.control, name: 'is_dlt' })
  // Pending and expired come from the customer side; keep them choosable while they are current.
  const statuses = item && !STATUSES.some((status) => status.value === item.values.status) ? [{ value: item.values.status, label: SENDER_ID_STATUS[item.status]?.label ?? item.values.status }, ...STATUSES] : STATUSES

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body: Record<string, unknown> = {
      sender_id: values.sender_id.trim(),
      user_id: item ? values.user_id : values.customers,
      status: values.status,
      ...priceInput(values),
      is_dlt: values.is_dlt,
      entity_id: values.is_dlt ? values.entity_id : null,
      description: values.description,
    }
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.message)
        if (item) form.reset(values)
        else navigate('/admin/senderid')
      },
      onError: (error) => setFormError(applyServerErrors(form, error, (name) => (!item && (name === 'user_id' || name.startsWith('user_id.')) ? 'customers' : name))),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      <FormSection title="Sender ID" icon={Tag}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="sender_id" label="Sender ID" required maxLength={11} description="Up to 11 characters." />
          <SelectField control={form.control} name="status" label="Status" required options={statuses} description="Active starts the validity period now." />
          {item ? (
            <ComboboxField control={form.control} name="user_id" label="Customer" required options={options.customers} className="sm:col-span-2" />
          ) : (
            <div className="sm:col-span-2">
              <SearchCheckListField control={form.control} name="customers" label="Customers" required options={options.customers} noun="customers" placeholder="Search customers" />
            </div>
          )}
        </FormGrid>
      </FormSection>
      <FormSection title="Price">
        <FormGrid columns={2}>
          <PriceFields control={form.control} options={options} />
        </FormGrid>
      </FormSection>
      <FormSection title="India DLT" icon={FileText} description={options.dlt ? 'Registered with the DLT platform.' : 'Only needed for messages to India.'}>
        <div className="grid gap-4">
          <SwitchField control={form.control} name="is_dlt" label="DLT registered" />
          {dlt && (
            <FormGrid columns={2}>
              <TextField control={form.control} name="entity_id" label="Entity ID" required />
              <TextareaField control={form.control} name="description" label="Description" rows={2} />
            </FormGrid>
          )}
          {item?.document && (
            <p className="text-body text-ink-muted">
              Supporting document:{' '}
              <a href={item.document} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-strong underline">
                open
              </a>
            </p>
          )}
        </div>
      </FormSection>
      <FormActions cancelTo="/admin/senderid" submitting={save.isPending} submitLabel={item ? 'Save changes' : 'Add sender ID'} />
    </form>
  )
}
