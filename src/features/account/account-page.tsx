import { useRef, useState } from 'react'
import { Building2, Camera, KeyRound, Link2, Loader2, Mail, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ConfirmButton } from '@/components/confirm-button'
import { ComboboxField, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { PageTabs } from '@/components/page-tabs'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { classicUrl, sessionQueryKey, useSession } from '@/features/auth/session'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { toFormData, useApiAction, useApiGet, type ActionResult } from '@/lib/resource'
import { TIMEZONES } from '@/lib/timezones'

import { informationValues, NOTIFICATION_KEYS, NOTIFICATION_LABELS, type Account, type InformationValues } from './api'
import { NotificationsList } from './notifications-list'

/** /account: the signed-in customer's profile, business details, security and integrations (Blade: customer/Profile). */
export function AccountPage() {
  const account = useApiGet<Account>('/account')
  const session = useSession()

  return (
    <>
      <PageHeader eyebrow="Account" title="My profile" />
      {session.sub_account_session && (
        <Alert className="mb-4 rounded-xl">
          <AlertDescription>
            You are working on this account as {session.sub_account_session}. Only the account holder can change these settings.
          </AlertDescription>
        </Alert>
      )}
      {account.isLoading && <PageSkeleton />}
      {account.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={account.error} onRetry={() => account.refetch()} />
        </div>
      )}
      {account.data && (
        <PageTabs
          tabs={[
            { value: 'profile', label: 'Profile', content: <ProfileTab account={account.data} /> },
            { value: 'business', label: 'Business', content: <BusinessTab account={account.data} /> },
            { value: 'security', label: 'Security', content: <SecurityTab account={account.data} /> },
            { value: 'integrations', label: 'Integrations', content: <IntegrationsTab account={account.data} /> },
            { value: 'notifications', label: 'Notifications', content: <NotificationsList /> },
          ]}
        />
      )}
    </>
  )
}

/** After a password change or closing the account the server ends the session: go to sign-in. */
function useSignedOut() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return (result: ActionResult & { signed_out?: boolean }) => {
    if (!result.signed_out) return
    queryClient.clear()
    queryClient.setQueryData(sessionQueryKey, null)
    navigate('/login', { replace: true })
  }
}

// ── Profile ─────────────────────────────────────────────────────────────────

interface ProfileValues {
  first_name: string
  last_name: string
  email: string
  timezone: string
  locale: string
  /** Asked only when the email changes (it is the sign-in name). */
  current_password: string
}

function ProfileTab({ account }: { account: Account }) {
  const { user, options } = account
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: ProfileValues) => ['patch', '/account', body], ['account', 'session'])
  const form = useForm<ProfileValues>({
    defaultValues: {
      first_name: user.first_name,
      last_name: user.last_name ?? '',
      email: user.email,
      timezone: user.timezone ?? '',
      locale: user.locale ?? options.languages[0]?.value ?? 'en',
      current_password: '',
    },
  })
  const email = useWatch({ control: form.control, name: 'email' })
  const emailChanged = email.trim().toLowerCase() !== user.email.toLowerCase()

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body = emailChanged ? values : { ...values, current_password: undefined }
    save.mutate(body as ProfileValues, {
      onSuccess: (result) => {
        toast.success(result.message)
        form.reset({ ...values, current_password: '' })
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <div className="grid gap-4">
      <AvatarSection account={account} />
      <form onSubmit={submit} noValidate className="grid gap-4">
        <FormAlert message={formError} />
        <FormSection
          title="Your details"
          icon={UserRound}
          description={user.last_access_at ? `Last signed in ${formatDateTime(user.last_access_at)}.` : undefined}
        >
          <FormGrid columns={2}>
            <TextField control={form.control} name="first_name" label="First name" required autoComplete="given-name" />
            <TextField control={form.control} name="last_name" label="Last name" autoComplete="family-name" />
            <TextField control={form.control} name="email" label="Email" type="email" required autoComplete="email" />
            {emailChanged && (
              <TextField
                control={form.control}
                name="current_password"
                label="Current password"
                type="password"
                required
                autoComplete="current-password"
                description="Needed to change the email you sign in with."
              />
            )}
            <ComboboxField control={form.control} name="timezone" label="Time zone" required options={TIMEZONES} clearable={false} />
            <SelectField control={form.control} name="locale" label="Language" required options={options.languages} />
          </FormGrid>
          <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
        </FormSection>
      </form>
    </div>
  )
}

function SaveRow({ pending, disabled, label = 'Save changes' }: { pending: boolean; disabled?: boolean; label?: string }) {
  return (
    <div className="mt-6 flex justify-end">
      <Button type="submit" disabled={pending || disabled} className="min-w-32">
        {pending && <Loader2 className="animate-spin" />}
        {label}
      </Button>
    </div>
  )
}

function AvatarSection({ account }: { account: Account }) {
  const session = useSession()
  const input = useRef<HTMLInputElement>(null)
  const upload = useApiAction((body: FormData) => ['post', '/account/avatar', body], ['account', 'session'])
  const remove = useApiAction(() => ['delete', '/account/avatar'], ['account', 'session'])
  const { user } = account
  const initials = `${user.first_name.charAt(0)}${user.last_name?.charAt(0) ?? ''}`.toUpperCase()

  return (
    <FormSection title="Picture" icon={Camera}>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar className="size-16">
          {user.image_url && <AvatarImage src={classicUrl(session, user.image_url)} alt="" />}
          <AvatarFallback className="text-title font-bold">{initials}</AvatarFallback>
        </Avatar>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          className="sr-only"
          aria-label="Choose a picture"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) upload.mutate(toFormData({ image: file }), toastHandlers())
          }}
        />
        <Button type="button" variant="outline" disabled={upload.isPending} onClick={() => input.current?.click()}>
          {upload.isPending && <Loader2 className="animate-spin" />}
          {user.image_url ? 'Change picture' : 'Upload picture'}
        </Button>
        {user.image_url && (
          <Button type="button" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(undefined, toastHandlers())}>
            Remove
          </Button>
        )}
        <p className="basis-full text-meta text-ink-soft">JPG, PNG, GIF or WebP, up to 4 MB.</p>
      </div>
    </FormSection>
  )
}

// ── Business ────────────────────────────────────────────────────────────────

function BusinessTab({ account }: { account: Account }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: InformationValues) => ['put', '/account/information', body], ['account'])
  const form = useForm<InformationValues>({ defaultValues: informationValues(account.information) })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        form.reset(values)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="Business" icon={Building2} description="Used on invoices and as the default billing details.">
        <FormGrid columns={2}>
          <TextField control={form.control} name="company" label="Company" autoComplete="organization" />
          <TextField control={form.control} name="website" label="Website" type="url" placeholder="https://" />
          <TextField control={form.control} name="phone" label="Phone" required inputMode="tel" description="Digits only, with the country code." />
          <TextField control={form.control} name="tax_number" label="Tax number" />
          <TextField control={form.control} name="address" label="Address" required className="sm:col-span-2" />
          <TextField control={form.control} name="city" label="City" required />
          <TextField control={form.control} name="state" label="Region" />
          <TextField control={form.control} name="postcode" label="Postcode" />
          <TextField control={form.control} name="country" label="Country" required />
        </FormGrid>
      </FormSection>
      <FormSection title="Billing address" description="Only when invoices go to a different address.">
        <FormGrid columns={3}>
          <TextField control={form.control} name="financial_address" label="Address" />
          <TextField control={form.control} name="financial_city" label="City" />
          <TextField control={form.control} name="financial_postcode" label="Postcode" />
        </FormGrid>
      </FormSection>
      <FormSection title="Email me about" icon={Mail}>
        <div className="grid gap-3 sm:grid-cols-2">
          {NOTIFICATION_KEYS.map((key) => (
            <SwitchField
              key={key}
              control={form.control}
              name={`notifications.${key}`}
              label={NOTIFICATION_LABELS[key].label}
              description={NOTIFICATION_LABELS[key].description}
            />
          ))}
        </div>
        <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── Security ────────────────────────────────────────────────────────────────

interface PasswordValues {
  current_password: string
  password: string
  password_confirmation: string
}

function SecurityTab({ account }: { account: Account }) {
  return (
    <div className="grid gap-4">
      <PasswordForm />
      {account.options.two_factor && <TwoFactor enabled={account.user.two_factor} />}
      {account.options.can_delete && <CloseAccount />}
    </div>
  )
}

function PasswordForm() {
  const signedOut = useSignedOut()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction<PasswordValues, never>((body) => ['post', '/account/password', body], [])
  const form = useForm<PasswordValues>({ defaultValues: { current_password: '', password: '', password_confirmation: '' } })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        signedOut(result)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate>
      <FormSection title="Password" icon={KeyRound} description="You sign in again after changing it.">
        <FormAlert message={formError} />
        <FormGrid columns={3}>
          <TextField control={form.control} name="current_password" label="Current password" type="password" required autoComplete="current-password" />
          <TextField control={form.control} name="password" label="New password" type="password" required autoComplete="new-password" />
          <TextField control={form.control} name="password_confirmation" label="Repeat new password" type="password" required autoComplete="new-password" />
        </FormGrid>
        <SaveRow pending={save.isPending} label="Change password" />
      </FormSection>
    </form>
  )
}

function TwoFactor({ enabled }: { enabled: boolean }) {
  const status = enabled ? 'disable' : 'enable'
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null)
  const sendCode = useApiAction(() => ['post', '/account/two-factor/code', { status }], [])
  const confirm = useApiAction<string, never>((value) => ['post', '/account/two-factor', { status, code: value }], ['account'])
  const regenerate = useApiAction(() => ['post', '/account/two-factor/backup-codes'], [])
  type WithCodes = ActionResult & { backup_codes?: string[] }

  return (
    <FormSection
      title="Two-step sign-in"
      icon={ShieldCheck}
      description={enabled ? 'On: signing in also asks for a code we email you.' : 'Off: add a code sent by email to each sign-in.'}
    >
      {!sent ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={enabled ? 'outline' : 'default'}
            disabled={sendCode.isPending}
            onClick={() => sendCode.mutate(undefined, toastHandlers(() => setSent(true)))}
          >
            {sendCode.isPending && <Loader2 className="animate-spin" />}
            {enabled ? 'Turn off' : 'Turn on'}
          </Button>
          {enabled && (
            <Button
              type="button"
              variant="ghost"
              disabled={regenerate.isPending}
              onClick={() => regenerate.mutate(undefined, toastHandlers((result: WithCodes) => setBackupCodes(result.backup_codes ?? null)))}
            >
              New backup codes
            </Button>
          )}
        </div>
      ) : (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            confirm.mutate(
              code,
              toastHandlers((result: WithCodes) => {
                setSent(false)
                setCode('')
                setBackupCodes(result.backup_codes ?? null)
              }),
            )
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="two-factor-code" className="text-body font-semibold text-ink">
              Code from the email
            </Label>
            <Input
              id="two-factor-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
              className="w-40 tracking-[0.3em] tabular-nums"
            />
          </div>
          <Button type="submit" disabled={code.length !== 6 || confirm.isPending}>
            Confirm
          </Button>
          <Button type="button" variant="ghost" onClick={() => setSent(false)}>
            Cancel
          </Button>
        </form>
      )}
      {backupCodes && (
        <div className="mt-4 rounded-lg border border-line bg-card p-4">
          <p className="text-body font-semibold text-ink">Backup codes</p>
          <p className="text-meta text-ink-muted">Keep these somewhere safe. Each works once if you cannot get the email. They are shown only now.</p>
          <ul className="mt-3 grid grid-cols-2 gap-1 font-mono text-body sm:grid-cols-4">
            {backupCodes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </FormSection>
  )
}

function CloseAccount() {
  const signedOut = useSignedOut()
  const [password, setPassword] = useState('')
  const close = useApiAction<string, never>((value) => ['delete', '/account', { password: value }], [])

  return (
    <FormSection title="Close account" icon={Trash2} description="Your account is disabled and you are signed out. Contact support to open it again.">
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1.5">
          <Label htmlFor="close-password" className="text-body font-semibold text-ink">
            Password
          </Label>
          <Input id="close-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-64" />
        </div>
        {password ? (
          <ConfirmButton
            title="Close your account?"
            description="You are signed out at once and cannot sign in again."
            confirmLabel="Close account"
            pending={close.isPending}
            onConfirm={(done) =>
              close.mutate(password, {
                onSuccess: (result) => {
                  done()
                  toast.success(result.message)
                  signedOut(result)
                },
                onError: (error) => {
                  done()
                  toast.error(errorMessage(error))
                },
              })
            }
          >
            Close account
          </ConfirmButton>
        ) : (
          <Button size="sm" variant="outline" disabled>
            Close account
          </Button>
        )}
      </div>
    </FormSection>
  )
}

// ── Integrations ────────────────────────────────────────────────────────────

function IntegrationsTab({ account }: { account: Account }) {
  return (
    <div className="grid gap-4">
      <WebhookForm url={account.user.webhook_url ?? ''} />
      {account.options.dlt && <DltForm entity={account.user.dlt_entity_id ?? ''} telemarketer={account.user.dlt_telemarketer_id ?? ''} />}
    </div>
  )
}

function WebhookForm({ url }: { url: string }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: { webhook_url: string }) => ['put', '/account/webhook', body], ['account'])
  const form = useForm({ defaultValues: { webhook_url: url } })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        form.reset(values)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate>
      <FormSection title="Webhook" icon={Link2} description="We post delivery reports and incoming messages to this address.">
        <FormAlert message={formError} />
        <TextField control={form.control} name="webhook_url" label="Webhook URL" type="url" required placeholder="https://example.com/sms-events" />
        <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

function DltForm({ entity, telemarketer }: { entity: string; telemarketer: string }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: { dlt_entity_id: string; dlt_telemarketer_id: string }) => ['put', '/account/dlt', body], ['account'])
  const form = useForm({ defaultValues: { dlt_entity_id: entity, dlt_telemarketer_id: telemarketer } })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        form.reset(values)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate>
      <FormSection title="DLT registration" description="Your TRAI DLT entity and telemarketer IDs, needed to send in India.">
        <FormAlert message={formError} />
        <FormGrid columns={2}>
          <TextField control={form.control} name="dlt_entity_id" label="Entity ID" />
          <TextField control={form.control} name="dlt_telemarketer_id" label="Telemarketer ID" />
        </FormGrid>
        <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}
