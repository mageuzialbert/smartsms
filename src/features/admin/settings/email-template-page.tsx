import { useState } from 'react'
import { Eye, Mail, Pencil } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useParams } from 'react-router'

import { FormActions, FormAlert, FormSection, TextareaField, TextField } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { useApiGet } from '@/lib/resource'

import type { EmailTemplateDetail } from './api'
import { HtmlPreview } from './shared'
import { useSettingsSave } from './use-settings-save'

/** /admin/email-templates/:uid/show (Blade: admin/settings/EmailTemplates/show): one email's subject and body. */
export function EmailTemplatePage() {
  const { uid = '' } = useParams()
  const query = useApiGet<EmailTemplateDetail>(`/admin/email-templates/${uid}`)

  return (
    <>
      <PageHeader eyebrow="Email templates" title={query.data?.name ?? 'Email template'} description="Words in {braces} are filled in when the email is sent." />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {query.data && <TemplateForm key={query.dataUpdatedAt} template={query.data} />}
    </>
  )
}

function TemplateForm({ template }: { template: EmailTemplateDetail }) {
  const form = useForm({ defaultValues: { subject: template.subject, content: template.content } })
  const content = useWatch({ control: form.control, name: 'content' })
  const [preview, setPreview] = useState(false)
  const { save, pending, formError } = useSettingsSave<{ subject: string; content: string }>('put', `/admin/email-templates/${template.uid}`, form)

  return (
    <form onSubmit={form.handleSubmit((values) => save(values, values))} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection
        title="Email"
        icon={Mail}
        description={
          template.tags.length > 0 && (
            <span className="flex flex-wrap items-center gap-1.5">
              Uses
              {template.tags.map((tag) => (
                <code key={tag} className="rounded bg-muted px-1.5 py-0.5 font-mono text-meta text-ink">{`{${tag}}`}</code>
              ))}
            </span>
          )
        }
        action={
          <Button type="button" size="sm" variant="outline" onClick={() => setPreview((on) => !on)}>
            {preview ? <Pencil /> : <Eye />}
            {preview ? 'Edit' : 'Preview'}
          </Button>
        }
      >
        <div className="grid gap-4">
          <TextField control={form.control} name="subject" label="Subject" required maxLength={500} />
          {preview ? (
            <HtmlPreview html={content} title={`${template.name} preview`} />
          ) : (
            <TextareaField control={form.control} name="content" label="Body (HTML)" required rows={16} className="font-mono" />
          )}
        </div>
      </FormSection>
      <FormActions cancelTo="/admin/email-templates" submitting={pending} submitLabel="Save template" disabled={!form.formState.isDirty} />
    </form>
  )
}
