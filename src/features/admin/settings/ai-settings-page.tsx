import { Sparkles } from 'lucide-react'
import { useForm } from 'react-hook-form'

import { FormAlert, FormGrid, FormSection, SelectField, TextField } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Switch } from '@/components/ui/switch'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet } from '@/lib/resource'

import { secretPlaceholder } from './api'
import { SaveRow } from './shared'
import { useSettingsSave } from './use-settings-save'

interface AiSettings {
  enabled: boolean
  has_api_key: boolean
  model: string
  organization: string
  project: string
  role: string
}

type Values = Omit<AiSettings, 'enabled' | 'has_api_key'> & { api_key: string }

/** /admin/ai-settings (Blade: admin/settings/AllSettings/ai-settings): the OpenAI account used to write messages. */
export function AiSettingsPage() {
  const query = useApiGet<AiSettings>('/admin/ai-settings')
  const toggle = useApiAction((enabled: boolean) => ['post', '/admin/ai-settings/toggle', { enabled }], ['admin'])
  const data = query.data

  return (
    <>
      <PageHeader eyebrow="Settings" title="AI settings" description="Customers can ask AI to draft a message in the campaign builder." />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {data && (
        <div className="grid gap-4">
          <section className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-xl p-5">
            <div className="grid gap-0.5">
              <span className="text-body font-semibold text-ink">AI message writing</span>
              <span className="text-meta text-ink-muted">{data.has_api_key ? 'Uses the API key below.' : 'Save an API key first.'}</span>
            </div>
            <span className="flex items-center gap-2">
              <StatusPill tone={data.enabled ? 'success' : 'neutral'}>{data.enabled ? 'On' : 'Off'}</StatusPill>
              <Switch
                checked={data.enabled}
                disabled={toggle.isPending || (!data.enabled && !data.has_api_key)}
                aria-label="AI message writing"
                onCheckedChange={(on) => toggle.mutate(on, toastHandlers())}
              />
            </span>
          </section>
          <AiForm key={`${data.model}-${data.has_api_key}`} settings={data} />
        </div>
      )}
    </>
  )
}

function AiForm({ settings }: { settings: AiSettings }) {
  const form = useForm<Values>({
    defaultValues: { api_key: '', model: settings.model, organization: settings.organization, project: settings.project, role: settings.role || 'user' },
  })
  const { save, pending, formError } = useSettingsSave<Values>('post', '/admin/ai-settings', form, (values) => ({ ...values, api_key: '' }))

  return (
    <form onSubmit={form.handleSubmit((values) => save(values, values))} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="OpenAI account" icon={Sparkles} description="Keys are made at platform.openai.com. Every draft is billed to this account.">
        <FormGrid columns={2}>
          <TextField
            control={form.control}
            name="api_key"
            label="API key"
            type="password"
            required={!settings.has_api_key}
            autoComplete="new-password"
            placeholder={secretPlaceholder(settings.has_api_key)}
          />
          <TextField control={form.control} name="model" label="Model" required placeholder="gpt-4o" />
          <TextField control={form.control} name="organization" label="Organization ID" description="Optional." />
          <TextField control={form.control} name="project" label="Project ID" description="Optional." />
          <SelectField
            control={form.control}
            name="role"
            label="Prompt role"
            options={[
              { value: 'user', label: 'User' },
              { value: 'system', label: 'System' },
              { value: 'developer', label: 'Developer' },
            ]}
          />
        </FormGrid>
        <SaveRow pending={pending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}
