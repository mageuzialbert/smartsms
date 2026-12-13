import { FileText } from 'lucide-react'
import { useForm } from 'react-hook-form'

import { FormAlert, FormSection } from '@/components/form/form-kit'
import { RichTextField } from '@/components/form/rich-text-field'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { useApiGet } from '@/lib/resource'

import { SaveRow } from './shared'
import { useSettingsSave } from './use-settings-save'

const DOCUMENTS = {
  'terms-of-use': { title: 'Terms of use', description: 'Shown on the sign-up page. Customers agree to it when they create an account.' },
  'privacy-policy': { title: 'Privacy policy', description: 'Linked from the sign-up page and the site footer.' },
} as const

/** /admin/terms-of-use (Blade: admin/settings/AllSettings/terms-of-use). */
export function TermsOfUsePage() {
  return <LegalPage document="terms-of-use" />
}

/** /admin/privacy-policy (Blade: admin/settings/AllSettings/privacy-policy). */
export function PrivacyPolicyPage() {
  return <LegalPage document="privacy-policy" />
}

function LegalPage({ document }: { document: keyof typeof DOCUMENTS }) {
  const query = useApiGet<{ content: string }>(`/admin/legal/${document}`)
  const { title, description } = DOCUMENTS[document]

  return (
    <>
      <PageHeader eyebrow="Settings" title={title} description={description} />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {query.data && <LegalForm document={document} title={title} content={query.data.content} />}
    </>
  )
}

function LegalForm({ document, title, content }: { document: string; title: string; content: string }) {
  const form = useForm({ defaultValues: { content } })
  const { save, pending, formError } = useSettingsSave<{ content: string }>('put', `/admin/legal/${document}`, form)

  return (
    <form onSubmit={form.handleSubmit((values) => save(values, values))} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title={title} icon={FileText} description="Leave it empty to hide the page. Scripts and forms are removed when you save.">
        <RichTextField control={form.control} name="content" label="Content" rows={18} />
        <SaveRow pending={pending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}
