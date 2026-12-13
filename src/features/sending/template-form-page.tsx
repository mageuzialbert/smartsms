import { useState } from 'react'
import { FileText, ShieldCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { FormActions, FormAlert, FormGrid, FormSection, SelectField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { TemplateOptions, TemplateRow } from './api'
import { MessageField } from './message-field'

interface Values {
  name: string
  message: string
  dlt_template_id: string
  dlt_category: string
  sender_id: string
}

const DLT_CATEGORIES = [
  { value: 'promotional', label: 'Promotional' },
  { value: 'transactional', label: 'Transactional' },
  { value: 'service_explicit', label: 'Service explicit' },
  { value: 'service_implicit', label: 'Service implicit' },
]

/** /templates/create and /templates/:uid/show (Blade: customer/Templates/create). */
export function TemplateFormPage() {
  const { uid } = useParams()
  const options = useApiGet<TemplateOptions>('/templates/options')
  const template = useApiGet<TemplateRow>(uid ? `/templates/${uid}` : null)

  if (options.isLoading || (uid && template.isLoading)) return <PageSkeleton />
  const error = options.error ?? template.error
  if (error || !options.data || (uid && !template.data)) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={error} onRetry={() => (options.error ? options.refetch() : template.refetch())} />
      </div>
    )
  }
  return <TemplateForm key={uid ?? 'new'} options={options.data} template={template.data ?? null} />
}

function TemplateForm({ options, template }: { options: TemplateOptions; template: TemplateRow | null }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  // In DLT mode a saved template is fixed: the registered text cannot change.
  const locked = options.needs_dlt && !!template
  const save = useApiAction((values: Values) => {
    const body = options.needs_dlt ? values : { name: values.name, message: values.message }
    return template ? ['patch', `/templates/${template.uid}`, body] : ['post', '/templates', body]
  })
  const form = useForm<Values>({
    defaultValues: {
      name: template?.name ?? '',
      message: template?.message ?? '',
      dlt_template_id: template?.dlt_template_id ?? '',
      dlt_category: template?.dlt_category ?? '',
      sender_id: template?.sender_id ?? '',
    },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate('/templates')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <>
      <PageHeader eyebrow="SMS templates" title={template ? template.name : 'New template'} />
      <form onSubmit={submit} noValidate className="mx-auto grid max-w-3xl gap-4">
        {locked && (
          <Alert className="rounded-xl">
            <AlertDescription>DLT templates cannot be changed once registered. Create a new template instead.</AlertDescription>
          </Alert>
        )}
        {options.needs_dlt && !template && (
          <Alert className="rounded-xl">
            <AlertDescription>The template is reviewed before you can use it.</AlertDescription>
          </Alert>
        )}
        <FormAlert message={formError} />
        <FormSection title="Template" icon={FileText}>
          <div className="grid gap-4">
            <TextField control={form.control} name="name" label="Name" required disabled={locked} autoFocus={!template} placeholder="e.g. Order shipped" />
            <MessageField control={form.control} name="message" required tags={options.tags} disabled={locked} />
          </div>
        </FormSection>
        {options.needs_dlt && (
          <FormSection title="DLT registration" icon={ShieldCheck}>
            <FormGrid columns={3}>
              <TextField control={form.control} name="dlt_template_id" label="DLT template ID" required disabled={locked} />
              <SelectField control={form.control} name="dlt_category" label="Category" required disabled={locked} options={DLT_CATEGORIES} />
              <SelectField
                control={form.control}
                name="sender_id"
                label="Sender ID"
                required
                disabled={locked}
                options={options.sender_ids.map((item) => ({ value: item.id, label: item.sender_id }))}
                placeholder={options.sender_ids.length ? 'Choose' : 'No active sender ID'}
              />
            </FormGrid>
          </FormSection>
        )}
        <FormActions cancelTo="/templates" submitting={save.isPending} disabled={locked} submitLabel={template ? 'Save changes' : 'Create template'} />
      </form>
    </>
  )
}
