import { useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Copy, Link2, Loader2, MessageSquareText, Settings2 } from 'lucide-react'
import { Controller, useForm, useWatch, type Control } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { classicUrl, useSession } from '@/features/auth/session'
import { cn } from '@/lib/utils'

import { useSaveMessages, useUpdateGroup, type GroupDetail } from './api'

/** The bar at the end of a tab's form. */
function SaveBar({ pending, label = 'Save changes' }: { pending: boolean; label?: string }) {
  return (
    <div className="flex justify-end">
      <Button type="submit" disabled={pending} className="h-10 min-w-32 rounded-xl px-5 font-bold">
        {pending && <Loader2 className="animate-spin" />}
        {label}
      </Button>
    </div>
  )
}

// ── Settings ─────────────────────────────────────────────────────────────────

const settingsSchema = z.object({
  name: z.string().trim().min(1, 'Give the group a name').max(191),
  originator: z.enum(['sender_id', 'phone_number']),
  sender_id: z.string().max(191),
  phone_number: z.string(),
  send_welcome_sms: z.boolean(),
  unsubscribe_notification: z.boolean(),
  send_keyword_message: z.boolean(),
})

type SettingsValues = z.infer<typeof settingsSchema>

const ORIGINATORS = [
  { value: 'sender_id', label: 'Sender ID' },
  { value: 'phone_number', label: 'Phone number' },
] as const

/** The Settings tab: name, who messages come from, and the automatic messages. */
export function GroupSettingsTab({ group }: { group: GroupDetail }) {
  const update = useUpdateGroup(group.uid)
  const [formError, setFormError] = useState<string | null>(null)
  const { verification, sender_ids, phone_numbers } = group.sender
  const fromNumber = verification && group.sender_id !== null && phone_numbers.includes(group.sender_id)

  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      name: group.name,
      originator: fromNumber ? 'phone_number' : 'sender_id',
      sender_id: fromNumber ? '' : (group.sender_id ?? ''),
      phone_number: fromNumber ? (group.sender_id ?? '') : '',
      send_welcome_sms: group.send_welcome_sms,
      unsubscribe_notification: group.unsubscribe_notification,
      send_keyword_message: group.send_keyword_message,
    },
  })
  const originator = useWatch({ control: form.control, name: 'originator' })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    update.mutate(
      {
        ...values,
        name: values.name.trim(),
        originator: verification ? values.originator : null,
        sender_id: verification && values.originator === 'phone_number' ? null : values.sender_id.trim() || null,
        phone_number: verification && values.originator === 'phone_number' ? values.phone_number || null : null,
      },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          form.reset(values)
        },
        onError: (error) => setFormError(applyServerErrors(form, error)),
      },
    )
  })

  return (
    <form onSubmit={submit} noValidate className="grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      <FormSection title="Group" icon={Settings2}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="name" label="Name" required />
          {verification ? (
            <div className="grid gap-3">
              <div className="grid gap-1.5">
                <span className="text-body font-semibold text-ink">Send from</span>
                <Controller
                  control={form.control}
                  name="originator"
                  render={({ field }) => (
                    <div role="radiogroup" aria-label="Send from" className="flex gap-1.5">
                      {ORIGINATORS.map((choice) => (
                        <button
                          key={choice.value}
                          type="button"
                          role="radio"
                          aria-checked={field.value === choice.value}
                          onClick={() => field.onChange(choice.value)}
                          className={cn(
                            'h-8 rounded-full border px-3.5 text-body font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
                            field.value === choice.value
                              ? 'border-brand-600/30 bg-brand-100 font-semibold text-brand-800'
                              : 'border-line bg-card text-ink-muted hover:border-input hover:text-ink',
                          )}
                        >
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  )}
                />
              </div>
              {originator === 'sender_id' ? (
                <SelectField
                  control={form.control}
                  name="sender_id"
                  label="Sender ID"
                  noneLabel="None"
                  options={sender_ids.map((id) => ({ value: id, label: id }))}
                  description={sender_ids.length === 0 ? 'You have no approved sender ID yet.' : undefined}
                />
              ) : (
                <SelectField
                  control={form.control}
                  name="phone_number"
                  label="Phone number"
                  noneLabel="None"
                  options={phone_numbers.map((number) => ({ value: number, label: number }))}
                  description={phone_numbers.length === 0 ? 'You have no phone number yet.' : undefined}
                />
              )}
            </div>
          ) : (
            <TextField
              control={form.control}
              name="sender_id"
              label="Sender ID"
              placeholder="e.g. MYSHOP"
              description="Used for the welcome, sign-up and goodbye messages."
            />
          )}
        </FormGrid>
      </FormSection>

      <FormSection title="Automatic messages" icon={MessageSquareText} description="Write the messages themselves in the Messages tab.">
        <div className="grid gap-4">
          <SwitchField
            control={form.control}
            name="send_welcome_sms"
            label="Send welcome message"
            description="When someone joins the group, send them the welcome message."
          />
          <SwitchField
            control={form.control}
            name="unsubscribe_notification"
            label="Send unsubscribe notification"
            description="When someone leaves the group, send them the goodbye message."
          />
          <SwitchField
            control={form.control}
            name="send_keyword_message"
            label="Send keyword message"
            description="When someone joins by keyword, send the keyword's own reply instead of the group's message."
          />
        </div>
      </FormSection>
      <SaveBar pending={update.isPending} />
    </form>
  )
}

// ── Messages ─────────────────────────────────────────────────────────────────

/** The only tags these messages fill in (Tool::renderSMS with first_name and last_name). */
const MESSAGE_TAGS = [
  { tag: '{first_name}', label: 'First name' },
  { tag: '{last_name}', label: 'Last name' },
]

const messagesSchema = z.object({
  signup_sms: z.string().max(2000, 'Use at most 2,000 characters'),
  welcome_sms: z.string().max(2000, 'Use at most 2,000 characters'),
  unsubscribe_sms: z.string().max(2000, 'Use at most 2,000 characters'),
})

type MessagesValues = z.infer<typeof messagesSchema>

function MessageField({
  control,
  name,
  label,
  description,
}: {
  control: Control<MessagesValues>
  name: keyof MessagesValues
  label: string
  description: string
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null)
  const id = `message-${name}`
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const insert = (tag: string) => {
          const box = ref.current
          const start = box?.selectionStart ?? field.value.length
          const end = box?.selectionEnd ?? field.value.length
          field.onChange(field.value.slice(0, start) + tag + field.value.slice(end))
          window.requestAnimationFrame(() => {
            box?.focus()
            box?.setSelectionRange(start + tag.length, start + tag.length)
          })
        }
        return (
          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <Label htmlFor={id} className="text-body font-semibold text-ink">
                {label}
              </Label>
              <div className="flex flex-wrap gap-1" aria-label={`Insert a tag into ${label}`} role="group">
                {MESSAGE_TAGS.map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => insert(item.tag)}
                    className="h-6 rounded-full border border-line bg-card px-2 text-caption font-medium text-ink-muted hover:border-input hover:text-ink"
                  >
                    + {item.label}
                  </button>
                ))}
              </div>
            </div>
            <Textarea
              id={id}
              ref={(element) => {
                ref.current = element
                field.ref(element)
              }}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              rows={4}
              aria-invalid={fieldState.error ? true : undefined}
              className="rounded-lg border-input bg-card text-emphasis"
            />
            <div className="flex justify-between gap-2 text-meta">
              <span className={cn(fieldState.error ? 'font-medium text-destructive' : 'text-ink-soft')}>{fieldState.error?.message ?? description}</span>
              <span className="text-ink-soft tabular-nums">{field.value.length.toLocaleString()} / 2,000</span>
            </div>
          </div>
        )
      }}
    />
  )
}

function CopyLink({ label, url }: { label: string; url: string }) {
  const [copied, setCopied] = useState(false)
  const id = `link-${label.replace(/\W+/g, '-').toLowerCase()}`
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-body font-semibold text-ink">
        {label}
      </Label>
      <div className="flex gap-2">
        <Input id={id} readOnly value={url} onFocus={(event) => event.target.select()} className="h-10 rounded-lg bg-card text-body" />
        <Button
          type="button"
          variant="outline"
          className="h-10"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url)
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1500)
            } catch {
              toast.error('Copy did not work here. Select the link and copy it yourself.')
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
    </div>
  )
}

/** The Messages tab: sign-up, welcome and goodbye texts, and the public sign-up links. */
export function GroupMessagesTab({ group }: { group: GroupDetail }) {
  const session = useSession()
  const save = useSaveMessages(group.uid)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<MessagesValues>({
    resolver: zodResolver(messagesSchema),
    defaultValues: {
      signup_sms: group.messages.signup_sms ?? '',
      welcome_sms: group.messages.welcome_sms ?? '',
      unsubscribe_sms: group.messages.unsubscribe_sms ?? '',
    },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(
      {
        signup_sms: values.signup_sms.trim() || null,
        welcome_sms: values.welcome_sms.trim() || null,
        unsubscribe_sms: values.unsubscribe_sms.trim() || null,
      },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          form.reset(values)
        },
        onError: (error) => setFormError(applyServerErrors(form, error)),
      },
    )
  })

  return (
    <div className="grid max-w-4xl gap-4">
      <form onSubmit={submit} noValidate className="grid gap-4">
        <FormAlert message={formError} />
        <FormSection title="Messages" icon={MessageSquareText} description="Leave a message empty to send nothing.">
          <div className="grid gap-5">
            <MessageField
              control={form.control}
              name="signup_sms"
              label="Sign-up message"
              description="Sent to people who sign up on the public form or by keyword."
            />
            <MessageField
              control={form.control}
              name="welcome_sms"
              label="Welcome message"
              description="Sent when someone joins, if “Send welcome message” is on in Settings."
            />
            <MessageField
              control={form.control}
              name="unsubscribe_sms"
              label="Goodbye message"
              description="Sent when someone leaves, if “Send unsubscribe notification” is on in Settings."
            />
          </div>
        </FormSection>
        <SaveBar pending={save.isPending} label="Save messages" />
      </form>

      <FormSection title="Public links" icon={Link2} description="Share these so people can join or leave the group themselves.">
        <div className="grid gap-4">
          <CopyLink label="Sign-up page" url={classicUrl(session, group.public_paths.subscribe)} />
          <CopyLink label="Unsubscribe page" url={classicUrl(session, group.public_paths.unsubscribe)} />
        </div>
      </FormSection>
    </div>
  )
}
