import { useMemo, useState } from 'react'
import { CalendarClock, FileSpreadsheet, MessageSquareText, Send, Settings2, Users } from 'lucide-react'
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'

import { FileField } from '@/components/form/file-field'
import { ComboboxField, FormActions, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextField, TextareaField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { DELIMITER_OPTIONS } from '@/features/contacts/api'
import { countNumbers } from '@/features/contacts/helpers'
import { MessageField } from '@/features/sending/message-field'
import { SenderFields } from '@/features/sending/sender-fields'
import { formatNumber, plural } from '@/lib/format'
import { toFormData, useApiAction, useApiGet } from '@/lib/resource'
import { countSms } from '@/lib/sms'
import { TIMEZONES } from '@/lib/timezones'
import { useToday } from '@/lib/today'

import { CHANNELS, FREQUENCIES, MODES, UNITS, type Channel, type ComposerOptions, type Mode, type QuickSendResult, type UploadedList } from './api'
import { CheckListField } from './check-list'
import { buildPayload, type ComposerValues } from './payload'
import { FileStep } from './file-step'
import { ComposerPreview } from './preview'
import { useRecipientCount } from './use-recipient-count'
import { campaignValues } from './edit-defaults'
import type { CampaignDetail } from '@/features/reports/api'


/**
 * /{channel}/quick-send, /{channel}/campaign-builder and /{channel}/import:
 * one composer for SMS, voice, MMS, WhatsApp, Viber and OTP (Blade: the 18
 * customer/Campaigns views).
 */
export function ComposerPage({ channel, mode, edit }: { channel: Channel; mode: Mode; edit?: CampaignDetail }) {
  const options = useApiGet<ComposerOptions>(`/compose/${channel}/options`)
  if (options.isLoading) return <PageSkeleton />
  if (options.error || !options.data) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={options.error} onRetry={() => options.refetch()} />
      </div>
    )
  }
  return <Composer key={`${channel}-${mode}-${edit?.uid ?? ''}`} channel={channel} mode={mode} options={options.data} edit={edit} />
}

function isoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function Composer({ channel, mode, options, edit }: { channel: Channel; mode: Mode; options: ComposerOptions; edit?: CampaignDetail }) {
  const navigate = useNavigate()
  const today = useToday()
  const info = CHANNELS[channel]
  const [formError, setFormError] = useState<string | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [upload, setUpload] = useState<UploadedList | null>(null)
  const verification = options.sender.verification

  const form = useForm<ComposerValues>({
    defaultValues: {
      recipients: '',
      delimiter: 'new_line',
      country_code: options.countries.length === 1 ? options.countries[0]!.id : '',
      name: '',
      groups: [],
      originator: verification ? 'sender_id' : '',
      sender_id: verification && options.sender.sender_ids.length === 1 ? options.sender.sender_ids[0]! : '',
      phone_number: '',
      sender_ids: verification && options.sender.sender_ids.length === 1 ? [options.sender.sender_ids[0]!] : [],
      phone_numbers: [],
      template: '',
      message: '',
      dlt_template_id: '',
      sending_server: options.sending_servers.length === 1 ? options.sending_servers[0]!.id : '',
      use_recording: false,
      language: channel === 'voice' ? 'en-GB' : '',
      gender: 'female',
      media: null,
      schedule: false,
      schedule_date: isoDate(today),
      schedule_time: '09:00',
      timezone: options.timezone,
      frequency_cycle: 'onetime',
      frequency_amount: '1',
      frequency_unit: 'month',
      recurring_date: '',
      recurring_time: '09:00',
      send_copy: false,
      create_template: false,
      phone_column: '0',
      ...(edit ? campaignValues(edit, verification, options.timezone) : {}),
    },
  })

  const path = edit ? `/campaigns/${edit.uid}` : mode === 'quick' ? `/compose/${channel}/quick-send` : mode === 'campaign' ? `/compose/${channel}/campaign` : `/compose/${channel}/file/${upload?.id}/send`
  const send = useApiAction((body: FormData) => ['post', path, body], ['reports', 'campaigns'])

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    setWarnings([])
    if (mode === 'file' && !upload) {
      setFormError('Upload the list of numbers first.')
      return
    }
    send.mutate(toFormData(buildPayload({ channel, mode, options, values, upload })), {
      onSuccess: (result) => {
        const quick = result as unknown as QuickSendResult
        if (mode === 'quick' && quick.errors?.length) {
          toast.warning(result.message)
          setWarnings(quick.errors)
          return
        }
        toast.success(result.message)
        navigate(edit ? `/reports/campaigns/${edit.uid}/overview` : mode === 'quick' ? '/reports/all' : '/reports/campaigns')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  const scheduled = useWatch({ control: form.control, name: 'schedule' })
  const blocked = !options.has_subscription

  return (
    <>
      <PageHeader eyebrow={edit ? `${info.label} campaign` : info.label} title={edit ? `Edit ${edit.name}` : MODES[mode].title} />
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem]">
        <form onSubmit={submit} noValidate className="grid min-w-0 gap-4">
          {blocked && (
            <Alert className="rounded-xl">
              <AlertDescription>
                You need an active plan to send messages.{' '}
                <Link to="/subscriptions" className="font-semibold underline">
                  See plans
                </Link>
              </AlertDescription>
            </Alert>
          )}
          <FormAlert message={formError} />
          {warnings.length > 0 && (
            <Alert className="rounded-xl border-warning/40">
              <AlertDescription>
                <p className="font-semibold">Some numbers were not sent:</p>
                <ul className="mt-1 list-disc pl-5">
                  {warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {mode === 'quick' && <QuickRecipients form={form} options={options} />}
          {mode === 'campaign' && <CampaignRecipients form={form} options={options} named={!edit} />}
          {mode === 'file' && <FileStep channel={channel} form={form} upload={upload} onUpload={setUpload} />}

          <FormSection title="Sender" icon={Send} description={mode === 'quick' ? 'Who the message comes from.' : 'Pick several to send from them in turn.'}>
            {mode === 'quick' ? <SenderFields control={form.control} choices={options.sender} required={verification} /> : <CampaignSender form={form} options={options} />}
          </FormSection>

          <MessageSection channel={channel} mode={mode} form={form} options={options} savedMedia={edit?.media_url ?? null} />

          {mode !== 'quick' && (
            <FormSection title="When" icon={CalendarClock}>
              <div className="grid gap-4">
                <SwitchField control={form.control} name="schedule" label="Schedule for later" description="Otherwise it starts sending right away." />
                {scheduled && <ScheduleFields form={form} recurring={mode === 'campaign'} />}
              </div>
            </FormSection>
          )}

          {mode === 'campaign' && !edit && (
            <FormSection title="Extras" icon={Settings2}>
              <FormGrid columns={2}>
                <SwitchField control={form.control} name="send_copy" label="Email me a copy" />
                <SwitchField control={form.control} name="create_template" label="Save the message as a template" />
              </FormGrid>
            </FormSection>
          )}

          <FormActions
            cancelTo={edit ? `/reports/campaigns/${edit.uid}/overview` : '/'}
            submitting={send.isPending}
            disabled={blocked}
            submitLabel={edit ? 'Save changes' : mode === 'quick' ? 'Send' : scheduled ? 'Schedule' : 'Send campaign'}
          >
            <Summary channel={channel} mode={mode} form={form} options={options} upload={upload} />
          </FormActions>
        </form>
        <ComposerPreview channel={channel} mode={mode} form={form} options={options} upload={upload} savedMedia={edit?.media_url ?? null} />
      </div>
    </>
  )
}

type FormProps = { form: UseFormReturn<ComposerValues>; options: ComposerOptions }

function QuickRecipients({ form, options }: FormProps) {
  const [recipients, delimiter] = useWatch({ control: form.control, name: ['recipients', 'delimiter'] })
  const count = countNumbers(recipients, delimiter)
  return (
    <FormSection title="Recipients" icon={Users} description="Up to 100 numbers.">
      <div className="grid gap-4">
        <FormGrid columns={2}>
          <SelectField
            control={form.control}
            name="country_code"
            label="Country code"
            noneLabel="Numbers include their country code"
            options={options.countries.map((country) => ({ value: country.id, label: country.label }))}
          />
          <SelectField control={form.control} name="delimiter" label="Numbers are separated by" options={DELIMITER_OPTIONS} />
        </FormGrid>
        <TextareaField
          control={form.control}
          name="recipients"
          label="Phone numbers"
          required
          rows={5}
          placeholder={'255712345678\n255754000111'}
          description={`${plural(count, 'number')}${count > 100 ? ' — at most 100 at a time' : ''}`}
        />
      </div>
    </FormSection>
  )
}

function CampaignRecipients({ form, options, named = true }: FormProps & { named?: boolean }) {
  return (
    <FormSection title="Campaign" icon={Users}>
      <div className="grid gap-4">
        {named && <TextField control={form.control} name="name" label="Campaign name" required autoFocus placeholder="e.g. December offers" />}
        <CheckListField
          control={form.control}
          name="groups"
          label="Send to these groups"
          required
          options={options.groups.map((group) => ({ value: group.id, label: group.name, hint: `${formatNumber(group.subscribers)} subscribed` }))}
          empty={
            <>
              You have no contact group yet.{' '}
              <Link to="/contacts/create" className="font-semibold underline">
                Create one
              </Link>
            </>
          }
        />
      </div>
    </FormSection>
  )
}

/** Several sender IDs or numbers for a campaign; free text when sender IDs are not checked. */
function CampaignSender({ form, options }: FormProps) {
  const originator = useWatch({ control: form.control, name: 'originator' })
  const { sender } = options
  if (!sender.verification) {
    return <TextField control={form.control} name="sender_id" label="Sender ID" placeholder="e.g. MYSHOP" />
  }
  const kinds = [
    { value: 'sender_id', label: 'Sender IDs' },
    { value: 'phone_number', label: 'Phone numbers' },
  ]
  return (
    <div className="grid gap-4">
      <FormGrid columns={2}>
        <SelectField control={form.control} name="originator" label="Send from" required options={kinds} />
      </FormGrid>
      {originator === 'phone_number' ? (
        <CheckListField
          control={form.control}
          name="phone_numbers"
          label="Numbers"
          required
          columns={3}
          options={sender.phone_numbers.map((value) => ({ value, label: value }))}
          empty="You have no number that can send on this channel."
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
    </div>
  )
}

function MessageSection({ channel, mode, form, options, savedMedia = null }: FormProps & { channel: Channel; mode: Mode; savedMedia?: string | null }) {
  const info = CHANNELS[channel]
  const keep = savedMedia ? ' Leave empty to keep the current file.' : ''
  const [groups, useRecording] = useWatch({ control: form.control, name: ['groups', 'use_recording'] })
  const tags = useMemo(() => {
    const fromGroups = mode === 'campaign' ? options.groups.filter((group) => groups.includes(group.id)).flatMap((group) => group.tags) : []
    return [...new Set([...fromGroups, ...options.tags])]
  }, [groups, mode, options])
  const recording = channel === 'voice' && useRecording

  const applyTemplate = (id: string) => {
    const template = options.templates.find((item) => item.id === id)
    if (!template) return
    form.setValue('message', template.message, { shouldDirty: true })
    if (template.dlt_template_id) form.setValue('dlt_template_id', template.dlt_template_id)
  }

  return (
    <FormSection title="Message" icon={MessageSquareText}>
      <div className="grid gap-4">
        {channel === 'voice' && (
          <SwitchField control={form.control} name="use_recording" label="Play a recording" description="Upload an MP3 instead of having the text read out." />
        )}
        {recording ? (
          <FileField control={form.control} name="media" label="Recording" required={!savedMedia} accept="audio/mpeg,.mp3" description={`An MP3 file up to 20 MB.${keep}`} />
        ) : (
          <>
            {options.templates.length > 0 && (
              <FormGrid columns={2}>
                <SelectField
                  control={form.control}
                  name="template"
                  label="Start from a template"
                  noneLabel="No template"
                  options={options.templates.map((template) => ({ value: template.id, label: template.name }))}
                  onValueChange={applyTemplate}
                />
              </FormGrid>
            )}
            <MessageField control={form.control} name="message" required tags={tags} counter={info.counter} />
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
          </>
        )}
        {channel === 'whatsapp' && options.languages.length > 0 && (
          <FormGrid columns={2}>
            <ComboboxField control={form.control} name="language" label="Template language" options={options.languages} />
          </FormGrid>
        )}
        {info.media && (
          <FileField
            control={form.control}
            name="media"
            label={info.media === 'required' ? 'Picture or video' : 'Picture or video (optional)'}
            required={info.media === 'required' && !savedMedia}
            accept="image/*,video/*"
            description={`JPG, PNG, GIF, WebP, MP4 or MOV, up to 20 MB.${keep}`}
          />
        )}
        {(options.needs_dlt || options.sending_servers.length > 0) && (
          <FormGrid columns={2}>
            {options.needs_dlt && <TextField control={form.control} name="dlt_template_id" label="DLT template ID" required />}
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
        )}
      </div>
    </FormSection>
  )
}

function ScheduleFields({ form, recurring }: { form: UseFormReturn<ComposerValues>; recurring: boolean }) {
  const cycle = useWatch({ control: form.control, name: 'frequency_cycle' })
  return (
    <div className="grid gap-4">
      <FormGrid columns={3}>
        <TextField control={form.control} name="schedule_date" label="Date" required type="date" />
        <TextField control={form.control} name="schedule_time" label="Time" required type="time" />
        <ComboboxField control={form.control} name="timezone" label="Time zone" required clearable={false} options={TIMEZONES} />
      </FormGrid>
      {recurring && (
        <FormGrid columns={3}>
          <SelectField control={form.control} name="frequency_cycle" label="Repeat" required options={FREQUENCIES} />
          {cycle === 'custom' && (
            <>
              <TextField control={form.control} name="frequency_amount" label="Every" required inputMode="numeric" />
              <SelectField control={form.control} name="frequency_unit" label="Unit" required options={UNITS} />
            </>
          )}
          {cycle !== 'onetime' && (
            <>
              <TextField control={form.control} name="recurring_date" label="Stop repeating on" required type="date" />
              <TextField control={form.control} name="recurring_time" label="At" required type="time" />
            </>
          )}
        </FormGrid>
      )}
    </div>
  )
}

/** Recipients and SMS parts at the left of the save bar. */
function Summary({ channel, mode, form, options, upload }: FormProps & { channel: Channel; mode: Mode; upload: UploadedList | null }) {
  const message = useWatch({ control: form.control, name: 'message' })
  const count = useRecipientCount({ mode, form, options, upload })
  const parts = CHANNELS[channel].counter && message ? countSms(message).parts : null
  return (
    <span className="flex flex-wrap items-center gap-x-3 text-meta text-ink-muted">
      <span className="flex items-center gap-1.5">
        {mode === 'file' && <FileSpreadsheet className="size-3.5" aria-hidden />}
        {plural(count, 'recipient')}
      </span>
      {parts !== null && <span>{plural(parts, 'SMS part')} each</span>}
      {/* The preview beside the form shows the balance on wide screens. */}
      {options.balance !== null && <span className="lg:hidden">{formatNumber(options.balance)} units left</span>}
    </span>
  )
}
