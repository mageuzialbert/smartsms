import { useState } from 'react'
import { ImageIcon, KeyRound, MessageSquareReply, Repeat, Send, Trash2 } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { ConfirmButton } from '@/components/confirm-button'
import { FileField } from '@/components/form/file-field'
import { FormActions, FormAlert, FormGrid, FormSection, SelectField, TextField, TextareaField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { toFormData, useApiAction, useApiGet } from '@/lib/resource'

import type { KeywordRow, SenderChoices } from './api'
import { senderDefaults, senderPayload, type SenderValues } from './sender'
import { SenderFields } from './sender-fields'

interface Values extends SenderValues {
  title: string
  keyword_name: string
  reply_text: string
  reply_voice: string
  reply_mms: File | null
  billing_cycle: string
  frequency_amount: string
  frequency_unit: string
}

const CYCLES = [
  { value: 'non_expiry', label: 'Never expires' },
  { value: 'daily', label: 'Daily' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'custom', label: 'Custom' },
]

const UNITS = [
  { value: 'day', label: 'Days' },
  { value: 'week', label: 'Weeks' },
  { value: 'month', label: 'Months' },
  { value: 'year', label: 'Years' },
]

/** /keywords/create and /keywords/:uid/show: a keyword and its automatic replies (Blade: customer/keywords create/show). */
export function KeywordFormPage() {
  const { uid } = useParams()
  const choices = useApiGet<SenderChoices>('/keywords/options')
  const keyword = useApiGet<KeywordRow>(uid ? `/keywords/${uid}` : null)

  if (choices.isLoading || (uid && keyword.isLoading)) return <PageSkeleton />
  const error = choices.error ?? keyword.error
  if (error || !choices.data || (uid && !keyword.data)) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={error} onRetry={() => (choices.error ? choices.refetch() : keyword.refetch())} />
      </div>
    )
  }
  return <KeywordForm key={uid ?? 'new'} choices={choices.data} keyword={keyword.data ?? null} />
}

function KeywordForm({ choices, keyword }: { choices: SenderChoices; keyword: KeywordRow | null }) {
  const navigate = useNavigate()
  const can = useCan()
  const [formError, setFormError] = useState<string | null>(null)
  const canName = can('create_keywords')
  const save = useApiAction((body: FormData) => ['post', keyword ? `/keywords/${keyword.uid}` : '/keywords', body])
  const removeMms = useApiAction(() => ['delete', `/keywords/${keyword!.uid}/mms`])
  const form = useForm<Values>({
    defaultValues: {
      title: keyword?.title ?? '',
      keyword_name: keyword?.keyword_name ?? '',
      reply_text: keyword?.reply_text ?? '',
      reply_voice: keyword?.reply_voice ?? '',
      reply_mms: null,
      billing_cycle: 'non_expiry',
      frequency_amount: '',
      frequency_unit: 'month',
      ...senderDefaults(choices, keyword?.sender_id ?? null),
    },
  })
  const cycle = useWatch({ control: form.control, name: 'billing_cycle' })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body: Record<string, unknown> = {
      reply_text: values.reply_text,
      reply_voice: values.reply_voice,
      reply_mms: values.reply_mms ?? undefined,
      ...senderPayload(choices, values),
    }
    if (!keyword || canName) Object.assign(body, { title: values.title, keyword_name: values.keyword_name })
    if (!keyword) {
      body.billing_cycle = values.billing_cycle
      if (values.billing_cycle === 'custom') Object.assign(body, { frequency_amount: values.frequency_amount, frequency_unit: values.frequency_unit })
    }
    save.mutate(toFormData(body), {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate('/keywords')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <>
      <PageHeader eyebrow="Keywords" title={keyword ? keyword.keyword_name : 'New keyword'} />
      <form onSubmit={submit} noValidate className="mx-auto grid max-w-3xl gap-4">
        <FormAlert message={formError} />
        <FormSection title="Keyword" icon={KeyRound} description="When someone texts this word to you, they get the replies below.">
          <FormGrid columns={2}>
            <TextField control={form.control} name="keyword_name" label="Keyword" required disabled={!!keyword && !canName} autoFocus={!keyword} placeholder="e.g. JOIN" />
            <TextField control={form.control} name="title" label="Title" required disabled={!!keyword && !canName} placeholder="e.g. Join the newsletter" />
          </FormGrid>
        </FormSection>
        <FormSection title="Sender" icon={Send} description="Who the replies come from.">
          <SenderFields control={form.control} choices={choices} required={!keyword} />
        </FormSection>
        <FormSection title="Replies" icon={MessageSquareReply} description="Fill in at least one.">
          <div className="grid gap-4">
            <TextareaField control={form.control} name="reply_text" label="Text reply" rows={3} maxLength={2000} />
            <TextareaField control={form.control} name="reply_voice" label="Voice reply" rows={2} maxLength={2000} description="Read out when the reply is a call." />
            {keyword?.reply_mms ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-card px-3.5 py-3">
                <ImageIcon className="size-4 text-ink-muted" aria-hidden />
                <a href={keyword.reply_mms} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-body font-semibold text-brand-700 hover:underline">
                  Picture reply
                </a>
                <ConfirmButton
                  title="Remove the picture reply?"
                  description="People texting this keyword will no longer get the picture."
                  confirmLabel="Remove"
                  pending={removeMms.isPending}
                  onConfirm={(close) => removeMms.mutate(undefined, toastHandlers(close))}
                >
                  <Trash2 />
                  Remove
                </ConfirmButton>
              </div>
            ) : null}
            <FileField
              control={form.control}
              name="reply_mms"
              label={keyword?.reply_mms ? 'Replace the picture' : 'Picture reply'}
              accept="image/*"
              description="An image up to 5 MB, sent as MMS."
            />
          </div>
        </FormSection>
        {!keyword && (
          <FormSection title="Renewal" icon={Repeat}>
            <FormGrid columns={3}>
              <SelectField control={form.control} name="billing_cycle" label="Renews" required options={CYCLES} />
              {cycle === 'custom' && (
                <>
                  <TextField control={form.control} name="frequency_amount" label="Every" required inputMode="numeric" />
                  <SelectField control={form.control} name="frequency_unit" label="Unit" required options={UNITS} />
                </>
              )}
            </FormGrid>
          </FormSection>
        )}
        <FormActions cancelTo="/keywords" submitting={save.isPending} submitLabel={keyword ? 'Save changes' : 'Create keyword'} />
      </form>
    </>
  )
}
