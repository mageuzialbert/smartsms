import { useState } from 'react'
import { Megaphone, Send, Users } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { FormActions, FormAlert, FormGrid, FormSection, SelectField, TextareaField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { SearchCheckListField } from '@/components/form/search-check-list'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { formatDateTime, formatNumber } from '@/lib/format'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { AdminAnnouncement, AnnouncementOptions } from '../api'

type Delivery = 'app' | 'email' | 'sms'

interface Values {
  title: string
  description: string
  to: 'all' | 'some'
  user_ids: string[]
  delivery: Delivery
  sending_server: string
  sender_id: string
}

const DELIVERY: { value: Delivery; label: string }[] = [
  { value: 'app', label: 'Only in their app' },
  { value: 'email', label: 'In their app and by email' },
  { value: 'sms', label: 'In their app, and the title by SMS' },
]

/** Request body for POST /admin/announcements. */
function storeBody(values: Values) {
  return {
    title: values.title,
    description: values.description,
    to: values.to,
    user_ids: values.to === 'some' ? values.user_ids.map(Number) : [],
    send_by: values.delivery === 'sms' ? 'sms' : 'email',
    send_email: values.delivery === 'email',
    sending_server: values.delivery === 'sms' && values.sending_server ? Number(values.sending_server) : null,
    sender_id: values.delivery === 'sms' ? values.sender_id || null : null,
  }
}

/** /admin/announcements/create and /admin/announcements/:uid/edit (Blade: admin/announcements/create and edit). */
export function AnnouncementFormPage() {
  const { uid } = useParams()
  const record = useApiGet<AdminAnnouncement>(uid ? `/admin/announcements/${uid}` : null)
  const options = useApiGet<AnnouncementOptions>(uid ? null : '/admin/announcements/options', undefined, { staleTime: 60_000 })
  const error = record.error ?? options.error

  return (
    <>
      <PageHeader eyebrow="Announcements" title={uid ? 'Edit announcement' : 'New announcement'} />
      {(record.isLoading || options.isLoading) && <PageSkeleton />}
      {error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={error} onRetry={() => (record.error ? record.refetch() : options.refetch())} />
        </div>
      )}
      {uid ? record.data && <EditForm record={record.data} /> : options.data && <CreateForm options={options.data} />}
    </>
  )
}

function CreateForm({ options }: { options: AnnouncementOptions }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((values: Values) => ['post', '/admin/announcements', storeBody(values)], ['admin'])
  const form = useForm<Values>({
    defaultValues: { title: '', description: '', to: 'all', user_ids: [], delivery: 'app', sending_server: '', sender_id: '' },
  })
  const [to, delivery, picked] = useWatch({ control: form.control, name: ['to', 'delivery', 'user_ids'] })
  const withoutPhone =
    delivery === 'sms' ? options.customers.filter((item) => (to === 'all' || picked.includes(item.value)) && !item.has_phone).length : 0

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    if (values.to === 'some' && values.user_ids.length === 0) {
      form.setError('user_ids', { message: 'Choose at least one customer.' })
      return
    }
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate('/admin/announcements')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      <MessageSection form={form} />
      <FormSection title="Who gets it" icon={Users}>
        <div className="grid gap-4">
          <SelectField
            control={form.control}
            name="to"
            label="Customers"
            required
            options={[
              { value: 'all', label: `Every active customer (${formatNumber(options.customers.length)})` },
              { value: 'some', label: 'Only the customers I choose' },
            ]}
            className="sm:max-w-sm"
          />
          {to === 'some' && (
            <SearchCheckListField control={form.control} name="user_ids" label="Choose customers" required options={options.customers} placeholder="Search by name or email" noun="customers" />
          )}
        </div>
      </FormSection>
      <FormSection title="How" icon={Send}>
        <FormGrid columns={2}>
          <SelectField control={form.control} name="delivery" label="Send" required options={DELIVERY} className="sm:col-span-2" />
          {delivery === 'sms' && (
            <>
              <SelectField
                control={form.control}
                name="sending_server"
                label="SMS server"
                options={options.sending_servers}
                noneLabel="Do not send the SMS"
                description="The SMS is sent from the platform’s account, not the customers’."
              />
              <TextField control={form.control} name="sender_id" label="Sender ID" maxLength={20} />
              {withoutPhone > 0 && (
                <p className="text-meta text-warning sm:col-span-2">{formatNumber(withoutPhone)} of these customers have no phone number and get no SMS.</p>
              )}
            </>
          )}
        </FormGrid>
      </FormSection>
      <FormActions cancelTo="/admin/announcements" submitting={save.isPending} submitLabel="Send announcement" />
    </form>
  )
}

function EditForm({ record }: { record: AdminAnnouncement }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((values: Pick<Values, 'title' | 'description'>) => ['put', `/admin/announcements/${record.uid}`, values], ['admin'])
  const form = useForm<Values>({
    defaultValues: { title: record.title, description: record.description ?? '', to: 'all', user_ids: [], delivery: 'app', sending_server: '', sender_id: '' },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(
      { title: values.title, description: values.description },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          navigate('/admin/announcements')
        },
        onError: (error) => setFormError(applyServerErrors(form, error)),
      },
    )
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      <MessageSection
        form={form}
        description={`Sent ${formatDateTime(record.created_at)} to ${formatNumber(record.recipients)} customers; ${formatNumber(record.read)} have read it. Changes show in their app; emails and SMS already sent stay as they were.`}
      />
      <FormActions cancelTo="/admin/announcements" submitting={save.isPending} submitLabel="Save changes" />
    </form>
  )
}

function MessageSection({ form, description }: { form: ReturnType<typeof useForm<Values>>; description?: string }) {
  return (
    <FormSection title="Message" icon={Megaphone} description={description}>
      <div className="grid gap-5">
        <TextField control={form.control} name="title" label="Title" required maxLength={191} />
        <TextareaField control={form.control} name="description" label="Message" required rows={6} />
      </div>
    </FormSection>
  )
}
