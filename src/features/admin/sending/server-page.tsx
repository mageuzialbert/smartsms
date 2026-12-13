import { useId, useState } from 'react'
import { Eye, EyeOff, Gauge, Info, KeyRound, ListChecks, Network, Server } from 'lucide-react'
import { Controller, useForm, useWatch, type Control } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { FormActions, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextField, fieldControl, RequiredMark } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { SearchCheckListField } from '@/components/form/search-check-list'
import { PageHeader } from '@/components/page-header'
import { PageTabs } from '@/components/page-tabs'
import { StatusPill } from '@/components/status-pill'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { plural } from '@/lib/format'
import { useApiAction, useApiGet } from '@/lib/resource'
import { cn } from '@/lib/utils'

import {
  billingInput,
  CUSTOM_PARAMS,
  FEATURE_LABELS,
  QUOTA_UNITS,
  visibleFields,
  type CustomServerValues,
  type GatewayField,
  type GatewayForm,
  type SendingServerDetail,
  type ServerFeature,
} from './api'
import { ServerBillingTab } from './server-billing'
import { QueryPanel, SaveRow, UnitCostGrid } from './shared'

// ── Pages ───────────────────────────────────────────────────────────────────

/** /admin/sending-servers/create/:key (Blade: admin/SendingServer/create and create_custom): a new server of one gateway. */
export function ServerCreatePage() {
  const { key = '' } = useParams()
  const custom = key === 'custom'
  const form = useApiGet<GatewayForm>(custom ? null : `/admin/sending-servers/gateways/${encodeURIComponent(key)}`, undefined, { staleTime: 300_000 })

  return (
    <>
      <PageHeader eyebrow="Sending servers" title={custom ? 'Custom HTTP gateway' : (form.data?.name ?? 'New server')} description="Messages go out through it once it is on and a plan or customer uses it." />
      {custom ? (
        <CustomServerForm />
      ) : (
        <>
          <QueryPanel query={form} />
          {form.data && <GatewayServerForm form={form.data} />}
        </>
      )}
    </>
  )
}

/** /admin/sending-servers/:uid/show (Blade: admin/SendingServer/create, edit_custom, billing): one server's settings. */
export function ServerPage() {
  const { uid = '' } = useParams()
  const query = useApiGet<SendingServerDetail>(`/admin/sending-servers/${uid}`)
  const server = query.data

  return (
    <>
      <PageHeader
        eyebrow="Sending servers"
        title={server?.name ?? 'Sending server'}
        description={
          server && (
            <span className="inline-flex flex-wrap items-center gap-2">
              <StatusPill tone={server.status ? 'success' : 'neutral'}>{server.status ? 'On' : 'Off'}</StatusPill>
              {server.custom ? 'Custom HTTP gateway' : server.settings}
              {' · '}
              {server.usage.total ? `Used by ${plural(server.usage.plans, 'plan route')} and ${plural(server.usage.customers, 'customer route')}` : 'Not used by any plan or customer yet'}
            </span>
          )
        }
      />
      <QueryPanel query={query} />
      {server &&
        (server.custom ? (
          <CustomServerForm server={server} />
        ) : !server.form ? (
          <Alert>
            <AlertDescription>This server’s gateway ({server.settings}) is no longer supported, so its settings cannot be edited here.</AlertDescription>
          </Alert>
        ) : server.billing_enabled ? (
          <PageTabs
            tabs={[
              { value: 'settings', label: 'Settings', content: <GatewayServerForm form={server.form} uid={server.uid} /> },
              { value: 'billing', label: 'Country prices', content: <ServerBillingTab uid={server.uid} /> },
            ]}
          />
        ) : (
          <GatewayServerForm form={server.form} uid={server.uid} />
        ))}
    </>
  )
}

// ── Gateway server form ─────────────────────────────────────────────────────

interface GatewayValues {
  name: string
  quota_value: string
  quota_base: string
  quota_unit: string
  credentials: Record<string, string>
  features: Record<ServerFeature, boolean>
  country_mode: 'all' | 'some'
  countries: string[]
  billing: Record<string, string>
}

function GatewayServerForm({ form: layout, uid }: { form: GatewayForm; uid?: string }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction<Record<string, unknown>, { uid: string }>(
    (body) => (uid ? ['patch', `/admin/sending-servers/${uid}`, body] : ['post', '/admin/sending-servers', body]),
    ['admin'],
  )
  const form = useForm<GatewayValues>({
    defaultValues: {
      name: layout.values.name,
      quota_value: String(layout.values.quota_value),
      quota_base: String(layout.values.quota_base),
      quota_unit: layout.values.quota_unit,
      credentials: Object.fromEntries(layout.fields.map((field) => [field.name, field.value || (field.input === 'select' ? (field.options?.[0]?.value ?? '') : '')])),
      features: layout.values.features,
      country_mode: 'all',
      countries: [],
      billing: {},
    },
  })
  const credentials = useWatch({ control: form.control, name: 'credentials' })
  const countryMode = useWatch({ control: form.control, name: 'country_mode' })
  const fields = visibleFields(layout.fields, credentials ?? {})

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    // Fields of the other Zender mode are not sent.
    const shown = new Set(visibleFields(layout.fields, values.credentials).map((field) => field.name))
    const body: Record<string, unknown> = {
      name: values.name,
      quota_value: values.quota_value,
      quota_base: values.quota_base,
      quota_unit: values.quota_unit,
      features: Object.fromEntries(layout.features.map((feature) => [feature, values.features[feature]])),
      ...Object.fromEntries(Object.entries(values.credentials).filter(([name]) => shown.has(name))),
    }
    if (!uid) {
      body.settings = layout.key
      if (layout.gateway_wise_billing) {
        body.country = values.country_mode === 'all' ? 'all' : values.countries
        body.billing = billingInput(values.billing)
      }
    }
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.message)
        if (uid) form.reset(values)
        else navigate(result.data ? `/admin/sending-servers/${result.data.uid}/show` : '/admin/sending-servers')
      },
      // Credential errors come back by field name; they live under credentials.* in the form.
      onError: (error) => setFormError(applyServerErrors(form, error, (name) => (layout.fields.some((field) => field.name === name) ? `credentials.${name}` : name))),
    })
  })

  return (
    <form onSubmit={submit} noValidate className={cn('grid gap-4', !uid && 'mx-auto max-w-4xl')}>
      <FormAlert message={formError} />
      {(layout.notes.length > 0 || layout.dlt_notice) && (
        <FormSection title="Setting it up" icon={Info}>
          <div className="grid gap-3 text-body text-ink-muted [&_a]:font-semibold [&_a]:text-brand-strong [&_a]:underline [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-meta [&_code]:break-all [&_code]:text-ink">
            {layout.notes.map((note, index) => (
              // Notes come from the app's own gateway templates (resources/data/sending-server-forms.json), not from users.
              <p key={index} dangerouslySetInnerHTML={{ __html: note.replaceAll('target="_blank"', 'target="_blank" rel="noopener noreferrer"') }} />
            ))}
            {layout.notes_pending_uid && <p>The callback address ends with the server’s ID, shown here once it is saved.</p>}
            {layout.dlt_notice && <p>India DLT: give each customer their DLT entity ID on the customer’s page.</p>}
          </div>
        </FormSection>
      )}

      <FormSection title="Credentials" icon={KeyRound} description={`What ${layout.name} gave you for its API.`}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="name" label="Server name" required description="Shown to admins when picking a server." className="sm:col-span-2" />
          {fields.map((field) => (
            <CredentialField key={field.name} control={form.control} field={field} />
          ))}
        </FormGrid>
      </FormSection>

      <FormSection title="Speed limit" icon={Gauge} description="How many messages it may send in each period.">
        <FormGrid columns={3}>
          <TextField control={form.control} name="quota_value" label="Messages" required inputMode="numeric" />
          <TextField control={form.control} name="quota_base" label="Every" required inputMode="numeric" />
          <SelectField control={form.control} name="quota_unit" label="Unit" required options={QUOTA_UNITS} />
        </FormGrid>
      </FormSection>

      {layout.features.length > 0 && (
        <FormSection title="What it can send" icon={ListChecks} description="Only switch on what your account with the provider supports.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {layout.features.map((feature) => (
              <SwitchField key={feature} control={form.control} name={`features.${feature}`} label={FEATURE_LABELS[feature]} />
            ))}
          </div>
          {uid && <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />}
        </FormSection>
      )}

      {!uid && layout.gateway_wise_billing && (
        <FormSection title="Country prices" icon={Network} description="What a message through this server costs, per country. You can change them later.">
          <div className="grid gap-4">
            <Controller
              control={form.control}
              name="country_mode"
              render={({ field }) => (
                <RadioGroup value={field.value} onValueChange={field.onChange} className="flex flex-wrap gap-6">
                  <Label className="flex items-center gap-2 font-medium">
                    <RadioGroupItem value="all" /> All active countries
                  </Label>
                  <Label className="flex items-center gap-2 font-medium">
                    <RadioGroupItem value="some" /> Some countries
                  </Label>
                </RadioGroup>
              )}
            />
            {countryMode === 'some' && <SearchCheckListField control={form.control} name="countries" label="Countries" required options={layout.countries} noun="countries" />}
            <UnitCostGrid control={form.control} prefix="billing" />
          </div>
        </FormSection>
      )}

      {(!uid || layout.features.length === 0) && (
        <FormActions cancelTo={uid ? '/admin/sending-servers' : '/admin/sending-servers/select'} submitting={save.isPending} submitLabel={uid ? 'Save changes' : 'Add server'} />
      )}
    </form>
  )
}

function CredentialField({ control, field }: { control: Control<GatewayValues>; field: GatewayField }) {
  const name = `credentials.${field.name}` as const
  if (field.input === 'select')
    return <SelectField control={control} name={name} label={field.label} required={field.required} options={field.options ?? []} description={field.help} />
  if (field.secret) return <SecretField control={control} name={name} label={field.label} required={field.required} placeholder={field.placeholder} />
  return (
    <TextField
      control={control}
      name={name}
      label={field.label}
      required={field.required}
      placeholder={field.placeholder}
      description={field.help}
      inputMode={field.input === 'number' ? 'numeric' : undefined}
      type={field.input === 'email' ? 'email' : 'text'}
      autoComplete="off"
      spellCheck={false}
    />
  )
}

/** A password, token or key: hidden until "Show" is pressed. */
function SecretField({ control, name, label, required, placeholder }: { control: Control<GatewayValues>; name: `credentials.${string}`; label: string; required?: boolean; placeholder?: string }) {
  const id = useId()
  const [shown, setShown] = useState(false)
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <div className="grid gap-1.5" data-invalid={fieldState.invalid || undefined}>
          <Label htmlFor={id} className="text-body font-semibold text-ink">
            {label}
            {required && <RequiredMark />}
          </Label>
          <div className="relative">
            <Input
              id={id}
              type={shown ? 'text' : 'password'}
              name={field.name}
              ref={field.ref}
              value={field.value ?? ''}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={placeholder}
              autoComplete="new-password"
              spellCheck={false}
              aria-invalid={fieldState.invalid || undefined}
              className={cn(fieldControl, 'pr-10')}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-1 size-8 -translate-y-1/2 text-ink-soft"
              onClick={() => setShown((value) => !value)}
              aria-label={shown ? `Hide ${label}` : `Show ${label}`}
            >
              {shown ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          {fieldState.error?.message && <p className="text-meta font-medium text-destructive">{fieldState.error.message}</p>}
        </div>
      )}
    />
  )
}

// ── Custom HTTP gateway ─────────────────────────────────────────────────────

const YES_NO = [
  { value: '1', label: 'Yes' },
  { value: '0', label: 'No' },
]
const CONTENT_TYPES = [
  { value: 'none', label: 'None' },
  { value: 'application/json', label: 'application/json' },
  { value: 'application/x-www-form-urlencoded', label: 'application/x-www-form-urlencoded' },
]
const ENCODINGS = ['none', 'gsm-7', 'ucs-2', 'utf-8', 'utf-16', 'utf-32', 'iso-8859-1', 'ucs-2be'].map((value) => ({ value, label: value === 'none' ? 'None' : value }))
const AUTHORIZATIONS = [
  { value: 'no_auth', label: 'No authorization' },
  { value: 'bearer_token', label: 'Bearer token' },
  { value: 'basic_auth', label: 'Basic auth' },
]
const PARAM_STATUS = [
  { value: '1', label: 'Send it' },
  { value: '0', label: 'Leave blank' },
]

type CustomValues = Record<string, string | boolean>

function customDefaults(values?: CustomServerValues): CustomValues {
  const base: CustomValues = {
    name: '',
    api_link: '',
    success_keyword: '',
    http_request_method: 'get',
    json_encoded_post: '0',
    content_type: 'none',
    content_type_accept: 'none',
    character_encoding: 'none',
    ssl_certificate_verification: '1',
    authorization: 'no_auth',
    multi_sms_delimiter: '',
    plain: true,
    schedule: true,
    quota_value: '60',
    quota_base: '1',
    quota_unit: 'minute',
    username_param: '',
    username_value: '',
    destination_param: '',
    message_param: '',
  }
  for (const param of CUSTOM_PARAMS) {
    base[`${param.key}_param`] = ''
    base[`${param.key}_value`] = ''
    base[`${param.key}_status`] = '0'
  }
  if (!values) return base
  const merged: CustomValues = { ...base }
  for (const [key, value] of Object.entries(values)) merged[key] = typeof value === 'boolean' ? value : String(value ?? '')
  return merged
}

function CustomServerForm({ server }: { server?: SendingServerDetail & { custom: true } }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction<CustomValues, { uid: string }>(
    (body) => (server ? ['put', `/admin/sending-servers/${server.uid}/custom`, body] : ['post', '/admin/sending-servers/custom', body]),
    ['admin'],
  )
  const form = useForm<CustomValues>({ defaultValues: customDefaults(server?.values) })
  const control = form.control as Control<CustomValues>

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        if (server) form.reset(values)
        else navigate(result.data ? `/admin/sending-servers/${result.data.uid}/show` : '/admin/sending-servers')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className={cn('grid gap-4', !server && 'mx-auto max-w-4xl')}>
      <FormAlert message={formError} />
      <FormSection title="Request" icon={Server} description="Where and how messages are sent to the provider.">
        <FormGrid columns={2}>
          <TextField control={control} name="name" label="Server name" required />
          <TextField control={control} name="api_link" label="Base URL" required placeholder="https://api.example.com/send" />
          <TextField control={control} name="success_keyword" label="Success keyword" required description="Text in the provider’s answer that means the message was accepted." />
          <SelectField control={control} name="http_request_method" label="Method" required options={[{ value: 'get', label: 'GET' }, { value: 'post', label: 'POST' }]} />
          <SelectField control={control} name="json_encoded_post" label="Send the body as JSON" required options={YES_NO} />
          <SelectField control={control} name="authorization" label="Authorization" required options={AUTHORIZATIONS} />
          <SelectField control={control} name="content_type" label="Content-Type" required options={CONTENT_TYPES} />
          <SelectField control={control} name="content_type_accept" label="Accept" required options={CONTENT_TYPES} />
          <SelectField control={control} name="character_encoding" label="Character encoding" required options={ENCODINGS} />
          <SelectField control={control} name="ssl_certificate_verification" label="Check the SSL certificate" required options={YES_NO} />
          <TextField control={control} name="multi_sms_delimiter" label="Delimiter for several numbers" placeholder="," description="Leave blank to send one number per request." />
        </FormGrid>
      </FormSection>

      <FormSection title="Parameters" icon={ListChecks} description="The names the provider uses for each value. Values can be fixed text.">
        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField control={control} name="username_param" label="Username parameter" required placeholder="username" />
            <TextField control={control} name="username_value" label="Username value" required />
            <TextField control={control} name="destination_param" label="Recipient parameter" required placeholder="to" />
            <TextField control={control} name="message_param" label="Message parameter" required placeholder="message" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-body">
              <thead>
                <tr className="text-meta text-ink-muted">
                  <th className="pb-2 font-semibold">Optional</th>
                  <th className="pb-2 font-semibold">Parameter</th>
                  <th className="pb-2 font-semibold">Value</th>
                  <th className="pb-2 font-semibold">When empty</th>
                </tr>
              </thead>
              <tbody>
                {CUSTOM_PARAMS.map((param) => (
                  <tr key={param.key} className="border-t border-line">
                    <td className="py-2 pr-3 font-medium text-ink">{param.label}</td>
                    <td className="py-2 pr-3">
                      <ParamInput control={control} name={`${param.key}_param`} label={`${param.label} parameter`} />
                    </td>
                    <td className="py-2 pr-3">
                      <ParamInput control={control} name={`${param.key}_value`} label={`${param.label} value`} />
                    </td>
                    <td className="py-2">
                      <SelectField control={control} name={`${param.key}_status`} label={`${param.label}: send`} options={PARAM_STATUS} className="[&_label]:sr-only" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </FormSection>

      <FormSection title="Speed and features" icon={Gauge}>
        <FormGrid columns={3}>
          <TextField control={control} name="quota_value" label="Messages" required inputMode="numeric" />
          <TextField control={control} name="quota_base" label="Every" required inputMode="numeric" />
          <SelectField control={control} name="quota_unit" label="Unit" required options={QUOTA_UNITS} />
          <SwitchField control={control} name="plain" label="Sends SMS" />
          <SwitchField control={control} name="schedule" label="Scheduling" />
        </FormGrid>
      </FormSection>

      <FormActions cancelTo={server ? '/admin/sending-servers' : '/admin/sending-servers/select'} submitting={save.isPending} submitLabel={server ? 'Save changes' : 'Add server'} />
    </form>
  )
}

function ParamInput({ control, name, label }: { control: Control<CustomValues>; name: string; label: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <div className="grid gap-1">
          <Input
            aria-label={label}
            name={field.name}
            ref={field.ref}
            value={String(field.value ?? '')}
            onChange={field.onChange}
            onBlur={field.onBlur}
            aria-invalid={fieldState.invalid || undefined}
            className={cn(fieldControl, 'h-9')}
          />
          {fieldState.error?.message && <span className="text-meta text-destructive">{fieldState.error.message}</span>}
        </div>
      )}
    />
  )
}
