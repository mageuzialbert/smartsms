import { useMemo, useState } from 'react'
import { Cake, CalendarClock, MessageSquareText, Send } from 'lucide-react'
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'

import { FileField } from '@/components/form/file-field'
import { ComboboxField, FormActions, FormAlert, FormGrid, FormSection, SelectField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CheckListField } from '@/features/compose/check-list'
import { MessageField } from '@/features/sending/message-field'
import { toFormData, useApiAction, useApiGet } from '@/lib/resource'
import { TIMEZONES } from '@/lib/timezones'

import { guessBirthdayField, type AutomationOptions } from './api'

const CHANNEL_LABEL: Record<string, string> = { sms: 'SMS', voice: 'Voice call', mms: 'MMS', whatsapp: 'WhatsApp', viber: 'Viber' }

interface Values {
  name: string
  contact_groups: string
  birthday_field: string
  before: string
  at: string
  timezone: string
  channel: string
  originator: '' | 'sender_id' | 'phone_number'
  sender_id: string
  sender_ids: string[]
  phone_numbers: string[]
  sending_server: string
  template: string
  message: string
  dlt_template_id: string
  language: string
  gender: string
  media: File | null
}

type Form = UseFormReturn<Values>

/** /automations/say-happy-birthday: a message sent to each contact on (or before) their birthday (Blade: customer/Automations/sayHappyBirthday). */
export function BirthdayPage() {
  const options = useApiGet<AutomationOptions>('/automations/options')
  return (
    <>
      <PageHeader eyebrow="Automations" title="Say happy birthday" />
      {options.isLoading && <PageSkeleton />}
      {options.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={options.error} onRetry={() => options.refetch()} />
        </div>
      )}
      {options.data && <BirthdayForm options={options.data} />}
    </>
  )
}

function BirthdayForm({ options }: { options: AutomationOptions }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: FormData) => ['post', '/automations', body], ['automations'])
  const { verification } = options.sender
  const form = useForm<Values>({
    defaultValues: {
      name: '',
      contact_groups: '',
      birthday_field: '',
      before: options.before[0]?.value ?? '0 day',
      at: '09:00',
      timezone: options.timezone,
      channel: options.channels[0] ?? 'sms',
      originator: verification ? 'sender_id' : '',
      sender_id: '',
      sender_ids: verification && options.sender.sender_ids.length === 1 ? [options.sender.sender_ids[0]!] : [],
      phone_numbers: [],
      sending_server: options.sending_servers.length === 1 ? options.sending_servers[0]!.id : '',
      template: '',
      message: '',
      dlt_template_id: '',
      language: 'en-GB',
      gender: 'female',
      media: null,
    },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body: Record<string, unknown> = {
      channel: values.channel,
      name: values.name,
      contact_groups: values.contact_groups,
      birthday_field: values.birthday_field,
      before: values.before,
      at: values.at,
      timezone: values.timezone,
      message: values.message,
      sending_server: values.sending_server || undefined,
      dlt_template_id: options.needs_dlt ? values.dlt_template_id : undefined,
    }
    if (values.channel === 'voice') Object.assign(body, { language: values.language, gender: values.gender })
    if (values.channel === 'whatsapp' && values.language) body.language = values.language
    if (values.channel === 'mms' || values.channel === 'whatsapp') body.media = values.media ?? undefined
    if (!verification) {
      if (values.sender_id.trim()) Object.assign(body, { originator: 'sender_id', sender_ids: [values.sender_id.trim()] })
    } else if (values.originator === 'phone_number') {
      Object.assign(body, { originator: 'phone_number', phone_numbers: values.phone_numbers })
    } else {
      Object.assign(body, { originator: 'sender_id', sender_ids: values.sender_ids })
    }
    save.mutate(toFormData(body), {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate('/automations')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  const blocked = !options.has_subscription || options.channels.length === 0

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      {!options.has_subscription && (
        <Alert className="rounded-xl">
          <AlertDescription>
            You need an active plan to send messages.{' '}
            <Link to="/subscriptions" className="font-semibold underline">
              See plans
            </Link>
          </AlertDescription>
        </Alert>
      )}
      {options.has_subscription && options.channels.length === 0 && (
        <Alert className="rounded-xl">
          <AlertDescription>Your plan does not let you build campaigns, which automations need.</AlertDescription>
        </Alert>
      )}
      <FormAlert message={formError} />
      <WhoSection form={form} options={options} />
      <WhenSection form={form} options={options} />
      <SenderSection form={form} options={options} />
      <MessageSection form={form} options={options} />
      <FormActions cancelTo="/automations" submitting={save.isPending} disabled={blocked} submitLabel="Start automation" />
    </form>
  )
}

function WhoSection({ form, options }: { form: Form; options: AutomationOptions }) {
  const groupId = useWatch({ control: form.control, name: 'contact_groups' })
  const fields = options.groups.find((group) => group.id === groupId)?.fields ?? []
  return (
    <FormSection title="Who" icon={Cake} description="Each contact in the group gets the message on their birthday, read from one of the group's fields.">
      <div className="grid gap-4">
        <TextField control={form.control} name="name" label="Name" required autoFocus placeholder="e.g. Birthday wishes" />
        <FormGrid columns={2}>
          <SelectField
            control={form.control}
            name="contact_groups"
            label="Contact group"
            required
            options={options.groups.map((group) => ({ value: group.id, label: group.name }))}
            onValueChange={(id) => form.setValue('birthday_field', guessBirthdayField(options.groups.find((group) => group.id === id)?.fields ?? []))}
          />
          <SelectField
            control={form.control}
            name="birthday_field"
            label="Birthday field"
            required
            disabled={!groupId}
            placeholder={groupId ? 'Choose a field' : 'Choose a group first'}
            options={fields.map((field) => ({ value: field.uid, label: field.label }))}
            description={groupId ? 'Dates must be written as YYYY-MM-DD.' : undefined}
          />
        </FormGrid>
      </div>
    </FormSection>
  )
}

function WhenSection({ form, options }: { form: Form; options: AutomationOptions }) {
  return (
    <FormSection title="When" icon={CalendarClock}>
      <FormGrid columns={3}>
        <SelectField control={form.control} name="before" label="Send" required options={options.before} />
        <TextField control={form.control} name="at" label="At" required type="time" />
        <ComboboxField control={form.control} name="timezone" label="Time zone" required clearable={false} options={TIMEZONES} />
      </FormGrid>
    </FormSection>
  )
}

function SenderSection({ form, options }: { form: Form; options: AutomationOptions }) {
  const [originator, channel] = useWatch({ control: form.control, name: ['originator', 'channel'] })
  const { sender } = options
  const numbers = options.channel_numbers[channel as keyof AutomationOptions['channel_numbers']] ?? []

  return (
    <FormSection title="Sender" icon={Send} description="Pick several to send from them in turn.">
      <div className="grid gap-4">
        <FormGrid columns={2}>
          <SelectField
            control={form.control}
            name="channel"
            label="Send as"
            required
            options={options.channels.map((value) => ({ value, label: CHANNEL_LABEL[value] ?? value }))}
          />
          {options.sending_servers.length > 0 && (
            <SelectField
              control={form.control}
              name="sending_server"
              label="Sending server"
              required
              options={options.sending_servers.map((server) => ({ value: server.id, label: server.name }))}
            />
          )}
        </FormGrid>
        {!sender.verification ? (
          <FormGrid columns={2}>
            <TextField control={form.control} name="sender_id" label="Sender ID" placeholder="e.g. MYSHOP" />
          </FormGrid>
        ) : (
          <>
            <FormGrid columns={2}>
              <SelectField
                control={form.control}
                name="originator"
                label="Send from"
                required
                options={[
                  { value: 'sender_id', label: 'Sender IDs' },
                  { value: 'phone_number', label: 'Phone numbers' },
                ]}
              />
            </FormGrid>
            {originator === 'phone_number' ? (
              <CheckListField
                control={form.control}
                name="phone_numbers"
                label="Numbers"
                required
                columns={3}
                options={numbers.map((value) => ({ value, label: value }))}
                empty="You have no number that can send this type of message."
              />
            ) : (
              <CheckListField
                control={form.control}
                name="sender_ids"
                label="Sender IDs"
                required
                columns={3}
                options={sender.sender_ids.map((value) => ({ value, label: value }))}
                empty={
                  <>
                    You have no active sender ID.{' '}
                    <Link to="/senderid/request" className="font-semibold underline">
                      Request one
                    </Link>
                  </>
                }
              />
            )}
          </>
        )}
      </div>
    </FormSection>
  )
}

function MessageSection({ form, options }: { form: Form; options: AutomationOptions }) {
  const [channel, groupId] = useWatch({ control: form.control, name: ['channel', 'contact_groups'] })
  const tags = useMemo(() => {
    const fromGroup = options.groups.find((group) => group.id === groupId)?.fields.map((field) => field.tag) ?? []
    return [...new Set([...fromGroup, ...options.tags])].filter(Boolean)
  }, [groupId, options])

  return (
    <FormSection title="Message" icon={MessageSquareText}>
      <div className="grid gap-4">
        {options.templates.length > 0 && (
          <FormGrid columns={2}>
            <SelectField
              control={form.control}
              name="template"
              label="Start from a template"
              noneLabel="No template"
              options={options.templates.map((template) => ({ value: template.id, label: template.name }))}
              onValueChange={(id) => {
                const template = options.templates.find((item) => item.id === id)
                if (!template) return
                form.setValue('message', template.message, { shouldDirty: true })
                if (template.dlt_template_id) form.setValue('dlt_template_id', template.dlt_template_id)
              }}
            />
          </FormGrid>
        )}
        <MessageField control={form.control} name="message" required tags={tags} counter={channel === 'sms'} />
        {channel === 'voice' && (
          <FormGrid columns={2}>
            <ComboboxField control={form.control} name="language" label="Voice language" required clearable={false} options={options.voice_languages} />
            <SelectField
              control={form.control}
              name="gender"
              label="Voice"
              required
              options={[
                { value: 'female', label: 'Female' },
                { value: 'male', label: 'Male' },
              ]}
            />
          </FormGrid>
        )}
        {channel === 'whatsapp' && options.languages.length > 0 && (
          <FormGrid columns={2}>
            <ComboboxField control={form.control} name="language" label="Template language" options={options.languages} />
          </FormGrid>
        )}
        {(channel === 'mms' || channel === 'whatsapp') && (
          <FileField
            control={form.control}
            name="media"
            label={channel === 'mms' ? 'Picture or video' : 'Picture or video (optional)'}
            required={channel === 'mms'}
            accept="image/*,video/*"
            description="JPG, PNG, GIF, WebP, MP4 or MOV, up to 20 MB."
          />
        )}
        {options.needs_dlt && channel === 'sms' && (
          <FormGrid columns={2}>
            <TextField control={form.control} name="dlt_template_id" label="DLT template ID" required />
          </FormGrid>
        )}
      </div>
    </FormSection>
  )
}
