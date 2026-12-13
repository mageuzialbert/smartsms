import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { BadgeCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { FileField } from '@/components/form/file-field'
import { FormActions, FormAlert, FormGrid, FormSection, SelectField, TextField, TextareaField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { toFormData, useApiAction, useApiGet } from '@/lib/resource'

import type { SenderIdPlans } from './api'

const schema = z.object({
  sender_id: z.string().trim().min(1, 'Enter the sender ID').max(11, 'A sender ID has at most 11 characters'),
  plan: z.string().min(1, 'Choose a plan'),
  description: z.string().max(2000, 'Use at most 2000 characters'),
  entity_id: z.string().max(191),
  document: z.instanceof(File).nullable(),
})

type Values = z.infer<typeof schema>

/** /senderid/request: ask the administrator for a new sender ID (Blade: customer/SenderID/create). */
export function SenderIdRequestPage() {
  const plans = useApiGet<SenderIdPlans>('/sender-ids/plans')
  if (plans.isLoading) return <PageSkeleton />
  if (plans.error || !plans.data) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={plans.error} onRetry={() => plans.refetch()} />
      </div>
    )
  }
  return <RequestForm options={plans.data} />
}

function RequestForm({ options }: { options: SenderIdPlans }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const request = useApiAction((values: Values) => ['post', '/sender-ids', toFormData({ ...values, document: values.document ?? undefined })])
  const form = useForm<Values>({
    resolver: zodResolver(
      options.needs_dlt
        ? schema.extend({ entity_id: z.string().trim().min(1, 'Enter your DLT entity ID').max(191) }).refine((values) => values.document, {
            path: ['document'],
            message: 'Attach your DLT registration document',
          })
        : schema,
    ),
    defaultValues: { sender_id: '', plan: options.plans.length === 1 ? String(options.plans[0]!.id) : '', description: '', entity_id: '', document: null },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    request.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate('/senderid')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  const planOptions = options.plans.map((plan) => ({ value: String(plan.id), label: `${plan.price_label} · ${plan.period}` }))

  return (
    <>
      <PageHeader eyebrow="Sending" title="Request sender ID" />
      <form onSubmit={submit} noValidate className="mx-auto grid max-w-3xl gap-4">
        {!options.has_subscription && (
          <Alert className="rounded-xl">
            <AlertDescription>
              You need an active plan before you can request a sender ID. <Link to="/subscriptions" className="font-semibold underline">See plans</Link>
            </AlertDescription>
          </Alert>
        )}
        <FormAlert message={formError} />
        <FormSection
          title="Sender ID"
          icon={BadgeCheck}
          description="The name your messages come from. The administrator reviews each request; once approved you pay for the plan and can send from it."
        >
          <FormGrid columns={2}>
            <TextField control={form.control} name="sender_id" label="Sender ID" required autoFocus maxLength={11} placeholder="e.g. MYSHOP" description="Up to 11 letters or digits." />
            <SelectField control={form.control} name="plan" label="Plan" required options={planOptions} placeholder="Choose a plan" />
          </FormGrid>
          <TextareaField className="mt-4" control={form.control} name="description" label="What you will send" placeholder="e.g. Order updates for our customers" />
        </FormSection>
        {options.needs_dlt && (
          <FormSection title="DLT registration" description="Your sender ID must be registered on the DLT platform.">
            <FormGrid columns={2}>
              <TextField control={form.control} name="entity_id" label="Entity ID" required />
              <FileField control={form.control} name="document" label="Registration document" required />
            </FormGrid>
          </FormSection>
        )}
        <FormActions cancelTo="/senderid" submitting={request.isPending} disabled={!options.has_subscription} submitLabel="Send request" />
      </form>
    </>
  )
}

