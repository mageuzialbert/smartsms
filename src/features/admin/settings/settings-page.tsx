import { useState } from 'react'
import { BadgeCheck, Bell, Building2, Clock, Image, KeyRound, Mail, Radio, ScrollText, ShieldCheck, Users } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'

import { FileInput } from '@/components/form/file-input'
import { ComboboxField, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextareaField, TextField } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { PageTabs, type PageTab } from '@/components/page-tabs'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { PermissionChecklist } from '@/features/admin/customers/permission-checklist'
import { toFormData, useApiGet } from '@/lib/resource'
import { TIMEZONES } from '@/lib/timezones'

import {
  NOTIFICATION_EVENTS,
  secretPlaceholder,
  SOCIAL_PROVIDERS,
  type AuthenticationSettings,
  type EmailSettings,
  type GeneralSettings,
  type NotificationSettings,
  type PusherSettings,
  type SystemSettings,
} from './api'
import { CopyBox, Note, SaveRow } from './shared'
import { useSettingsSave } from './use-settings-save'

/** /admin/settings (Blade: admin/settings/AllSettings/system_settings): every system setting, one tab per area. */
export function SettingsPage() {
  const query = useApiGet<SystemSettings>('/admin/settings')
  const data = query.data

  const tabs: PageTab[] = []
  if (data?.general) tabs.push({ value: 'general', label: 'General', content: <GeneralTab settings={data.general} /> })
  if (data?.email) tabs.push({ value: 'email', label: 'System email', content: <EmailTab settings={data.email} /> })
  if (data?.authentication) tabs.push({ value: 'authentication', label: 'Sign-in & sign-up', content: <AuthenticationTab settings={data.authentication} /> })
  if (data?.permissions) tabs.push({ value: 'permissions', label: 'Customer permissions', content: <PermissionsTab {...data.permissions} /> })
  if (data?.notifications) tabs.push({ value: 'notifications', label: 'Notifications', content: <NotificationsTab settings={data.notifications} /> })
  if (data?.pusher) tabs.push({ value: 'pusher', label: 'Live updates', content: <PusherTab settings={data.pusher} /> })
  if (data?.dlt) tabs.push({ value: 'dlt', label: 'DLT & billing', content: <DltTab settings={data.dlt} /> })
  if (data?.background_jobs) tabs.push({ value: 'jobs', label: 'Background jobs', content: <JobsTab {...data.background_jobs} /> })
  if (data?.license) tabs.push({ value: 'license', label: 'License', content: <LicenseTab {...data.license} /> })

  return (
    <>
      <PageHeader eyebrow="Settings" title="System settings" description="How the platform looks, signs people in, sends its own emails and notifies you." />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {data && <PageTabs tabs={tabs} />}
    </>
  )
}

// ── General ─────────────────────────────────────────────────────────────────

type GeneralValues = Omit<GeneralSettings, 'logo_url' | 'favicon_url' | 'options'>

function GeneralTab({ settings }: { settings: GeneralSettings }) {
  const { options, logo_url, favicon_url, ...defaults } = settings
  // Shown decoded (© rather than &copy;), as the classic form's input showed it.
  const form = useForm<GeneralValues>({ defaultValues: { ...defaults, footer_text: decodeEntities(defaults.footer_text) } })
  const [logo, setLogo] = useState<File | null>(null)
  const [favicon, setFavicon] = useState<File | null>(null)
  const { save, pending, formError } = useSettingsSave<GeneralValues, FormData>('post', '/admin/settings/general', form)

  const submit = form.handleSubmit((values) => save(toFormData({ ...values, app_logo: logo, app_favicon: favicon }), values))
  const countries = options.countries.map((name) => ({ value: name, label: name }))

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="Business" icon={Building2} description="Shown in the browser tab, on invoices and in emails.">
        <FormGrid columns={2}>
          <TextField control={form.control} name="app_name" label="Platform name" required maxLength={100} />
          <TextField control={form.control} name="app_title" label="Browser title" required maxLength={191} />
          <TextareaField control={form.control} name="company_address" label="Company address" required rows={3} description="Printed on invoices." />
          <TextField control={form.control} name="footer_text" label="Footer text" required maxLength={500} />
          <TextField control={form.control} name="app_keyword" label="Search keywords" maxLength={500} description="Comma separated, for search engines." />
          <ComboboxField control={form.control} name="country" label="Country" required options={countries} clearable={false} />
        </FormGrid>
      </FormSection>
      <FormSection title="Dates and language" icon={Clock}>
        <FormGrid columns={2}>
          <ComboboxField control={form.control} name="timezone" label="Time zone" required options={TIMEZONES} clearable={false} />
          <SelectField control={form.control} name="language" label="Default language" required options={options.languages} />
          <SelectField control={form.control} name="date_format" label="Date format" required options={options.date_formats} />
          <SelectField control={form.control} name="time_format" label="Time format" required options={options.time_formats} />
        </FormGrid>
      </FormSection>
      <FormSection title="Logo and icon" icon={Image} description="The logo is resized to 150 × 26 pixels and the icon to 32 × 32.">
        <FormGrid columns={2}>
          <ImagePicker id="app-logo" label="Logo" current={logo_url} file={logo} onChange={setLogo} accept="image/png,image/jpeg,image/gif,image/webp" />
          <ImagePicker id="app-favicon" label="Browser icon" current={favicon_url} file={favicon} onChange={setFavicon} accept="image/png,image/jpeg,image/x-icon,.ico" />
        </FormGrid>
      </FormSection>
      <FormSection title="Header script" icon={ScrollText} description="Added to every page, e.g. an analytics tag. Event handlers and javascript: links are removed.">
        <TextareaField control={form.control} name="custom_script" label="Script" rows={5} />
        <SaveRow pending={pending} disabled={!form.formState.isDirty && !logo && !favicon} />
      </FormSection>
    </form>
  )
}

/** "&copy; iPAB" → "© iPAB". Tags stay as text: a textarea's content is never parsed as HTML. */
function decodeEntities(value: string): string {
  const box = document.createElement('textarea')
  box.innerHTML = value
  return box.value
}

function ImagePicker({
  id,
  label,
  current,
  file,
  onChange,
  accept,
}: {
  id: string
  label: string
  current: string | null
  file: File | null
  onChange: (file: File | null) => void
  accept: string
}) {
  const preview = file ? URL.createObjectURL(file) : current
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className="text-body font-semibold text-ink">
        {label}
      </Label>
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid h-12 min-w-12 shrink-0 place-items-center rounded-lg border border-line bg-card px-2">
          {preview ? <img src={preview} alt="" className="max-h-9 w-auto max-w-40 object-contain" /> : <Image className="size-5 text-ink-soft" />}
        </div>
        <FileInput id={id} accept={accept} file={file} onChange={onChange} className="min-w-52 flex-1" />
      </div>
    </div>
  )
}

// ── System email ────────────────────────────────────────────────────────────

type EmailValues = Omit<EmailSettings, 'has_password'> & { password: string }

function EmailTab({ settings }: { settings: EmailSettings }) {
  const { has_password, ...rest } = settings
  const form = useForm<EmailValues>({ defaultValues: { ...rest, password: '' } })
  const driver = useWatch({ control: form.control, name: 'driver' })
  const { save, pending, formError } = useSettingsSave<EmailValues>('post', '/admin/settings/email', form, (values) => ({ ...values, password: '' }))

  return (
    <form onSubmit={form.handleSubmit((values) => save(values, values))} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="System email" icon={Mail} description="Used for sign-up, password and notification emails.">
        <FormGrid columns={2}>
          <SelectField
            control={form.control}
            name="driver"
            label="Send with"
            required
            options={[
              { value: 'smtp', label: 'SMTP server' },
              { value: 'sendmail', label: 'Sendmail (this server)' },
            ]}
          />
          <div />
          <TextField control={form.control} name="from_email" label="From address" type="email" required />
          <TextField control={form.control} name="from_name" label="From name" required />
          {driver === 'smtp' && (
            <>
              <TextField control={form.control} name="host" label="SMTP host" required placeholder="smtp.example.com" />
              <TextField control={form.control} name="port" label="Port" required inputMode="numeric" placeholder="587" />
              <SelectField
                control={form.control}
                name="encryption"
                label="Encryption"
                required
                options={[
                  { value: 'tls', label: 'TLS' },
                  { value: 'ssl', label: 'SSL' },
                ]}
              />
              <TextField control={form.control} name="username" label="Username" required autoComplete="off" />
              <TextField
                control={form.control}
                name="password"
                label="Password"
                type="password"
                required={!has_password}
                autoComplete="new-password"
                placeholder={secretPlaceholder(has_password)}
              />
            </>
          )}
        </FormGrid>
        <SaveRow pending={pending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── Authentication ──────────────────────────────────────────────────────────

type AuthValues = Record<string, string | boolean>

function AuthenticationTab({ settings }: { settings: AuthenticationSettings }) {
  const defaults: AuthValues = { ...settings, captcha_secret_key: '' }
  for (const { key } of SOCIAL_PROVIDERS) defaults[`${key}_client_secret`] = ''
  const form = useForm<AuthValues>({ defaultValues: defaults })
  const values = useWatch({ control: form.control }) as AuthValues
  const clearSecrets = (saved: AuthValues) => {
    const next: AuthValues = { ...saved, captcha_secret_key: '' }
    for (const { key } of SOCIAL_PROVIDERS) next[`${key}_client_secret`] = ''
    return next
  }
  const { save, pending, formError } = useSettingsSave<AuthValues>('post', '/admin/settings/authentication', form, clearSecrets)
  const captcha = !!values.captcha_in_login || !!values.captcha_in_client_registration

  return (
    <form onSubmit={form.handleSubmit((saved) => save(saved, saved))} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="Customer accounts" icon={Users}>
        <div className="grid gap-3 md:grid-cols-2">
          <SwitchField control={form.control} name="client_registration" label="Customers can sign up" />
          <SwitchField control={form.control} name="registration_verification" label="Confirm email on sign-up" />
          <SwitchField control={form.control} name="client_can_delete_account" label="Customers can delete their account" />
          <SwitchField control={form.control} name="client_can_create_subaccount" label="Customers can create sub-accounts" />
          <SwitchField control={form.control} name="client_can_delete_subaccount" label="Customers can delete sub-accounts" />
        </div>
      </FormSection>
      <FormSection title="Two-step sign-in" icon={ShieldCheck}>
        <div className="grid gap-3 md:grid-cols-2">
          <SwitchField control={form.control} name="two_factor" label="Ask for a code at sign-in" description="Everyone who turned it on in their account." />
          {values.two_factor && (
            <SelectField
              control={form.control}
              name="two_factor_send_by"
              label="Send the code by"
              required
              options={[
                { value: 'email', label: 'Email' },
                { value: 'sms', label: 'SMS' },
                { value: 'both', label: 'Email and SMS' },
              ]}
            />
          )}
        </div>
      </FormSection>
      <FormSection title="reCAPTCHA" icon={BadgeCheck} description="Google reCAPTCHA v2 keys.">
        <div className="grid gap-3 md:grid-cols-2">
          <SwitchField control={form.control} name="captcha_in_login" label="On the sign-in page" />
          <SwitchField control={form.control} name="captcha_in_client_registration" label="On the sign-up page" />
        </div>
        {captcha && (
          <FormGrid columns={2} className="mt-4">
            <TextField control={form.control} name="captcha_site_key" label="Site key" required />
            <TextField
              control={form.control}
              name="captcha_secret_key"
              label="Secret key"
              type="password"
              required={!settings.has_captcha_secret_key}
              autoComplete="new-password"
              placeholder={secretPlaceholder(settings.has_captcha_secret_key)}
            />
          </FormGrid>
        )}
      </FormSection>
      <FormSection title="Sign in with" icon={KeyRound} description="Each provider needs an app with this site's callback URL.">
        <div className="grid gap-4">
          {SOCIAL_PROVIDERS.map(({ key, label }) => {
            const isSet = settings[`has_${key}_client_secret`]
            return (
              <div key={key} className="grid gap-3">
                <SwitchField control={form.control} name={`login_with_${key}`} label={label} />
                {values[`login_with_${key}`] && (
                  <FormGrid columns={2}>
                    <TextField control={form.control} name={`${key}_client_id`} label="Client ID" required />
                    <TextField
                      control={form.control}
                      name={`${key}_client_secret`}
                      label="Client secret"
                      type="password"
                      required={!isSet}
                      autoComplete="new-password"
                      placeholder={secretPlaceholder(isSet)}
                    />
                  </FormGrid>
                )}
              </div>
            )
          })}
        </div>
        <SaveRow pending={pending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── Customer permissions ────────────────────────────────────────────────────

function PermissionsTab({ groups, selected }: NonNullable<SystemSettings['permissions']>) {
  const form = useForm<{ permissions: string[] }>({ defaultValues: { permissions: selected.filter((item) => item !== 'access_backend') } })
  const { save, pending, formError } = useSettingsSave<{ permissions: string[] }>('put', '/admin/settings/permissions', form)

  return (
    <form onSubmit={form.handleSubmit((values) => save(values, values))} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection
        title="What new customers can do"
        icon={ShieldCheck}
        description="Given to customers who sign up or are created from now on. Existing customers keep theirs; change them on each customer's page."
      >
        <Controller control={form.control} name="permissions" render={({ field }) => <PermissionChecklist groups={groups} value={field.value} onChange={field.onChange} />} />
        <SaveRow pending={pending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── Notifications ───────────────────────────────────────────────────────────

interface NotificationValues {
  flags: Record<string, boolean>
  notification_sms_gateway: string
  notification_sender_id: string
  notification_phone: string
  notification_from_name: string
  notification_email: string
}

function NotificationsTab({ settings }: { settings: NotificationSettings }) {
  const form = useForm<NotificationValues>({
    defaultValues: {
      flags: settings.flags,
      notification_sms_gateway: settings.gateway,
      notification_sender_id: settings.sender_id,
      notification_phone: settings.phone,
      notification_from_name: settings.from_name,
      notification_email: settings.email,
    },
  })
  const { save, pending, formError } = useSettingsSave<NotificationValues>('post', '/admin/settings/notifications', form)

  return (
    <form onSubmit={form.handleSubmit((values) => save(values, values))} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="Where to notify you" icon={Bell}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="notification_email" label="Email address" type="email" required />
          <TextField control={form.control} name="notification_from_name" label="Email from name" required />
          <TextField control={form.control} name="notification_phone" label="Phone number" required inputMode="tel" />
          <TextField control={form.control} name="notification_sender_id" label="SMS sender ID" required />
          <SelectField control={form.control} name="notification_sms_gateway" label="Send SMS through" required options={settings.gateways} placeholder="Choose a sending server" />
        </FormGrid>
      </FormSection>
      <FormSection title="What to notify you about" icon={Bell}>
        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead>
              <tr className="text-left text-meta text-ink-muted">
                <th className="py-2 pr-4 font-medium">Event</th>
                <th className="w-20 py-2 text-center font-medium">Email</th>
                <th className="w-20 py-2 text-center font-medium">SMS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {NOTIFICATION_EVENTS.map((event) => (
                <tr key={event.email}>
                  <td className="py-2.5 pr-4 text-ink">{event.label}</td>
                  {[event.email, event.sms].map((flag, index) => (
                    <td key={index} className="py-2.5 text-center">
                      {flag && (
                        <Controller
                          control={form.control}
                          name={`flags.${flag}`}
                          render={({ field }) => (
                            <Checkbox
                              aria-label={`${event.label} by ${index === 0 ? 'email' : 'SMS'}`}
                              checked={!!field.value}
                              onCheckedChange={(on) => field.onChange(on === true)}
                            />
                          )}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SaveRow pending={pending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── Pusher ──────────────────────────────────────────────────────────────────

type PusherValues = Omit<PusherSettings, 'has_secret'> & { app_secret: string }

function PusherTab({ settings }: { settings: PusherSettings }) {
  const { has_secret, ...rest } = settings
  const form = useForm<PusherValues>({ defaultValues: { ...rest, app_secret: '' } })
  const { save, pending, formError } = useSettingsSave<PusherValues>('post', '/admin/settings/pusher', form, (values) => ({ ...values, app_secret: '' }))
  const on = useWatch({ control: form.control, name: 'broadcast_driver' }) === 'pusher'

  return (
    <form onSubmit={form.handleSubmit((values) => save(values, values))} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="Live updates (Pusher)" icon={Radio} description="Pushes new chat messages to open pages. Without it, pages refresh on their own every few seconds.">
        <FormGrid columns={2}>
          <SelectField
            control={form.control}
            name="broadcast_driver"
            label="Live updates"
            required
            options={[
              { value: 'pusher', label: 'On (Pusher)' },
              { value: 'log', label: 'Off' },
            ]}
          />
          <TextField control={form.control} name="app_cluster" label="Cluster" required={on} placeholder="e.g. eu" />
          <TextField control={form.control} name="app_id" label="App ID" required={on} inputMode="numeric" />
          <TextField control={form.control} name="app_key" label="Key" required={on} />
          <TextField
            control={form.control}
            name="app_secret"
            label="Secret"
            type="password"
            required={on && !has_secret}
            autoComplete="new-password"
            placeholder={secretPlaceholder(has_secret)}
          />
        </FormGrid>
        <SaveRow pending={pending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── DLT & billing ───────────────────────────────────────────────────────────

function DltTab({ settings }: { settings: { trai_dlt: boolean; gateway_wise_billing: boolean } }) {
  const form = useForm({ defaultValues: settings })
  const { save, pending, formError } = useSettingsSave<typeof settings>('post', '/admin/settings/dlt', form)

  return (
    <form onSubmit={form.handleSubmit((values) => save(values, values))} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="DLT and billing" icon={ScrollText}>
        <div className="grid gap-3 md:grid-cols-2">
          <SwitchField
            control={form.control}
            name="trai_dlt"
            label="India DLT rules (TRAI)"
            description="Messages need a registered DLT template and entity ID."
          />
          <SwitchField
            control={form.control}
            name="gateway_wise_billing"
            label="Price per sending server"
            description="Charge by the server a message goes through instead of only by country."
          />
        </div>
        <SaveRow pending={pending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── Background jobs & license (read-only) ───────────────────────────────────

function JobsTab({ php_path, command }: { php_path: string; command: string }) {
  return (
    <FormSection title="Background jobs" icon={Clock} description="Scheduled campaigns, automations and imports run from the server's cron.">
      <div className="grid gap-3">
        <p className="text-body text-ink">
          Add this line to the server's crontab. It uses <code className="font-mono text-meta">{php_path}</code>; change the path if PHP lives elsewhere.
        </p>
        <CopyBox value={command} />
      </div>
    </FormSection>
  )
}

function LicenseTab({ license_type, license }: { license_type: string; license: string }) {
  return (
    <FormSection title="License" icon={KeyRound}>
      <div className="grid gap-3">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-meta text-ink-muted">License type</dt>
            <dd className="text-body font-semibold text-ink">{license_type || 'Unknown'}</dd>
          </div>
          <div>
            <dt className="text-meta text-ink-muted">Purchase code</dt>
            <dd className="font-mono text-body text-ink">{license || 'Not set'}</dd>
          </div>
        </dl>
        <Note>The license is shown here for reference only. It cannot be changed from this page.</Note>
      </div>
    </FormSection>
  )
}
