import { useState } from 'react'
import { MessagesSquare } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'

import { FormActions, FormAlert, FormGrid, FormSection, SelectField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { MessageField } from '@/features/sending/message-field'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { ChatOptions } from './api'

interface Values {
  sender_id: string
  country_code: string
  recipient: string
  template: string
  message: string
  sending_server: string
}

/** /chat-box/new: text a number from one of your numbers to start a conversation (Blade: customer/ChatBox/new). */
export function ChatNewPage() {
  const options = useApiGet<ChatOptions>('/chat-box/options')
  return (
    <>
      <PageHeader eyebrow="Chat box" title="New conversation" />
      {options.isLoading && <PageSkeleton />}
      {options.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={options.error} onRetry={() => options.refetch()} />
        </div>
      )}
      {options.data && <NewChatForm options={options.data} />}
    </>
  )
}

function NewChatForm({ options }: { options: ChatOptions }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const start = useApiAction((body: Record<string, unknown>) => ['post', '/chat-box', body], ['chat-box', 'reports'])
  const form = useForm<Values>({
    defaultValues: {
      sender_id: options.phone_numbers.length === 1 ? options.phone_numbers[0]! : '',
      country_code: options.countries.length === 1 ? options.countries[0]!.id : '',
      recipient: '',
      template: '',
      message: '',
      sending_server: options.sending_servers.length === 1 ? options.sending_servers[0]!.id : '',
    },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    start.mutate(
      {
        sender_id: values.sender_id,
        country_code: values.country_code,
        recipient: values.recipient,
        message: values.message,
        sending_server: values.sending_server || undefined,
      },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          navigate('/chat-box')
        },
        onError: (error) => setFormError(applyServerErrors(form, error)),
      },
    )
  })

  const blocked = !options.has_subscription || options.phone_numbers.length === 0

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-3xl gap-4">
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
      {options.has_subscription && options.phone_numbers.length === 0 && (
        <Alert className="rounded-xl">
          <AlertDescription>
            Conversations need one of your own numbers that can send SMS.{' '}
            <Link to="/numbers/buy" className="font-semibold underline">
              Buy a number
            </Link>
          </AlertDescription>
        </Alert>
      )}
      <FormAlert message={formError} />
      <FormSection title="Conversation" icon={MessagesSquare} description="Replies to your number show up in the chat box.">
        <div className="grid gap-4">
          <FormGrid columns={2}>
            <SelectField
              control={form.control}
              name="sender_id"
              label="From your number"
              required
              options={options.phone_numbers.map((number) => ({ value: number, label: `+${number}` }))}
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
          <FormGrid columns={2}>
            <SelectField
              control={form.control}
              name="country_code"
              label="Country"
              required
              options={options.countries.map((country) => ({ value: country.id, label: country.label }))}
            />
            <TextField control={form.control} name="recipient" label="To" required inputMode="tel" placeholder="712345678" description="Without the country code." />
          </FormGrid>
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
                  if (template) form.setValue('message', template.message, { shouldDirty: true })
                }}
              />
            </FormGrid>
          )}
          <MessageField control={form.control} name="message" required counter />
        </div>
      </FormSection>
      <FormActions cancelTo="/chat-box" submitting={start.isPending} disabled={blocked} submitLabel="Send" />
    </form>
  )
}
