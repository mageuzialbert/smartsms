import { useState } from 'react'
import { Building2, CreditCard, KeyRound, Loader2, LogIn, Mail, Minus, Plus, Server, ShieldCheck, Trash2, UserRound, Webhook } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { AvatarUpload } from '@/components/avatar-upload'
import { ConfirmButton } from '@/components/confirm-button'
import { ComboboxField, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextField, fieldControl } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { PageTabs } from '@/components/page-tabs'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { informationValues, NOTIFICATION_KEYS, NOTIFICATION_LABELS, type InformationValues } from '@/features/account/api'
import { formatDate, formatDateTime, formatEndDate, formatNumber } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet } from '@/lib/resource'
import { TIMEZONES } from '@/lib/timezones'
import { cn } from '@/lib/utils'

import { SUBSCRIPTION_STATUS, unitsLabel, type CustomerDetail, type CustomerOptions } from '../api'
import { CoverageEditor } from '../coverage/coverage-editor'
import { PermissionChecklist } from './permission-checklist'
import { useLoginAs } from './use-login-as'

/** /admin/customers/:uid/show (Blade: admin/customer/show): one customer's account, business, permissions, plan, prices and sending. */
export function CustomerPage() {
  const { uid = '' } = useParams()
  const navigate = useNavigate()
  const can = useCan()
  const customer = useApiGet<CustomerDetail>(`/admin/customers/${uid}`)
  const options = useApiGet<CustomerOptions>('/admin/customers/options', undefined, { staleTime: 60_000 })
  const loginAs = useLoginAs()
  const remove = useApiAction(() => ['delete', `/admin/customers/${uid}`], ['admin'])
  const data = customer.data
  const error = customer.error ?? options.error

  return (
    <>
      <PageHeader
        eyebrow="Customers"
        title={data?.name ?? 'Customer'}
        actions={
          data && (
            <>
              {data.can_login_as && (
                <Button variant="outline" disabled={loginAs.isPending} onClick={() => loginAs.mutate(data.uid)}>
                  {loginAs.isPending ? <Loader2 className="animate-spin" /> : <LogIn />}
                  Log in as {data.first_name}
                </Button>
              )}
              {can('delete customer') && (
                <ConfirmButton
                  size="default"
                  title={`Delete ${data.name}?`}
                  description="Their contacts, campaigns, reports, invoices, sender IDs and plan are deleted too. Their numbers go back on sale. This cannot be undone."
                  pending={remove.isPending}
                  onConfirm={(close) =>
                    remove.mutate(undefined, toastHandlers(() => (close(), navigate('/admin/customers', { replace: true }))))
                  }
                >
                  <Trash2 />
                  Delete
                </ConfirmButton>
              )}
            </>
          )
        }
      />
      {(customer.isLoading || options.isLoading) && <PageSkeleton />}
      {error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={error} onRetry={() => (customer.error ? customer.refetch() : options.refetch())} />
        </div>
      )}
      {data && options.data && (
        <PageTabs
          tabs={[
            { value: 'account', label: 'Account', content: <AccountTab customer={data} options={options.data} /> },
            { value: 'business', label: 'Business', content: <BusinessTab customer={data} /> },
            { value: 'permissions', label: 'Permissions', content: <PermissionsTab customer={data} options={options.data} /> },
            { value: 'plan', label: 'Plan & units', content: <PlanTab customer={data} /> },
            {
              value: 'pricing',
              label: 'Pricing',
              content: (
                <CoverageEditor
                  path={`/admin/customers/${data.uid}/coverage`}
                  canEdit={can('edit customer')}
                  blocked={data.subscription?.active ? null : 'Custom prices need an active plan. Assign a plan first.'}
                />
              ),
            },
            { value: 'sending', label: 'Sending', content: <SendingTab customer={data} options={options.data} /> },
          ]}
        />
      )}
    </>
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

// ── Account ─────────────────────────────────────────────────────────────────

interface AccountValues {
  first_name: string
  last_name: string
  email: string
  timezone: string
  locale: string
  password: string
  password_confirmation: string
}

function AccountTab({ customer, options }: { customer: CustomerDetail; options: CustomerOptions }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Partial<AccountValues>) => ['patch', `/admin/customers/${customer.uid}`, body], ['admin'])
  const form = useForm<AccountValues>({
    defaultValues: {
      first_name: customer.first_name,
      last_name: customer.last_name ?? '',
      email: customer.email,
      timezone: customer.timezone ?? 'UTC',
      locale: customer.locale ?? options.languages[0]?.value ?? 'en',
      password: '',
      password_confirmation: '',
    },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body: Partial<AccountValues> = { ...values }
    if (!values.password) {
      delete body.password
      delete body.password_confirmation
    }
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.message)
        form.reset({ ...values, password: '', password_confirmation: '' })
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <div className="grid gap-4">
      <AvatarUpload name={customer.name} imageUrl={customer.image_url} path={`/admin/customers/${customer.uid}/avatar`} />
      <form onSubmit={submit} noValidate className="grid gap-4">
        <FormAlert message={formError} />
        <FormSection
          title="Details"
          icon={UserRound}
          description={
            <>
              Joined {formatDate(customer.created_at)}
              {customer.last_access_at ? ` · last signed in ${formatDateTime(customer.last_access_at)}` : ' · never signed in'}
              {customer.parent && (
                <>
                  {' · sub-account of '}
                  <Link to={`/admin/customers/${customer.parent.uid}/show`} className="font-medium underline">
                    {customer.parent.name}
                  </Link>
                </>
              )}
            </>
          }
          action={<StatusPill tone={customer.status ? 'success' : 'neutral'}>{customer.status ? 'Active' : 'Disabled'}</StatusPill>}
        >
          <FormGrid columns={2}>
            <TextField control={form.control} name="first_name" label="First name" required autoComplete="off" />
            <TextField control={form.control} name="last_name" label="Last name" autoComplete="off" />
            <TextField control={form.control} name="email" label="Email" type="email" required autoComplete="off" />
            <ComboboxField control={form.control} name="timezone" label="Time zone" required options={TIMEZONES} clearable={false} />
            <SelectField control={form.control} name="locale" label="Language" required options={options.languages} />
          </FormGrid>
        </FormSection>
        <FormSection title="New password" icon={KeyRound} description="Leave empty to keep their password.">
          <FormGrid columns={2}>
            <TextField control={form.control} name="password" label="Password" type="password" autoComplete="new-password" />
            <TextField control={form.control} name="password_confirmation" label="Repeat password" type="password" autoComplete="new-password" />
          </FormGrid>
          <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
        </FormSection>
      </form>
    </div>
  )
}

// ── Business ────────────────────────────────────────────────────────────────

function BusinessTab({ customer }: { customer: CustomerDetail }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: InformationValues) => ['put', `/admin/customers/${customer.uid}/information`, body], ['admin'])
  const form = useForm<InformationValues>({ defaultValues: informationValues(customer.information) })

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
      <FormSection title="Business" icon={Building2} description="Shown on their invoices.">
        <FormGrid columns={2}>
          <TextField control={form.control} name="company" label="Company" />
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
      <FormSection title="Emails they get" icon={Mail}>
        <div className="grid gap-3 sm:grid-cols-2">
          {NOTIFICATION_KEYS.map((key) => (
            <SwitchField key={key} control={form.control} name={`notifications.${key}`} label={NOTIFICATION_LABELS[key].label} />
          ))}
        </div>
        <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── Permissions ─────────────────────────────────────────────────────────────

function PermissionsTab({ customer, options }: { customer: CustomerDetail; options: CustomerOptions }) {
  const can = useCan()
  const save = useApiAction((permissions: string[]) => ['put', `/admin/customers/${customer.uid}/permissions`, { permissions }], ['admin'])
  const form = useForm<{ permissions: string[] }>({ defaultValues: { permissions: customer.permissions.filter((item) => item !== 'access_backend') } })
  const submit = form.handleSubmit((values) =>
    save.mutate(values.permissions, toastHandlers(() => form.reset(values))),
  )

  return (
    <form onSubmit={submit} noValidate>
      <FormSection title="What they can do" icon={ShieldCheck} description="Everyone can open the dashboard. Sub-accounts never get more than their main account.">
        <Controller
          control={form.control}
          name="permissions"
          render={({ field }) => <PermissionChecklist groups={options.permissions} value={field.value} onChange={field.onChange} />}
        />
        {can('edit customer') && <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />}
      </FormSection>
    </form>
  )
}

// ── Plan & units ────────────────────────────────────────────────────────────

function PlanTab({ customer }: { customer: CustomerDetail }) {
  const can = useCan()
  const subscription = customer.subscription
  const status = subscription ? (SUBSCRIPTION_STATUS[subscription.status] ?? { label: subscription.status, tone: 'neutral' as const }) : null

  return (
    <div className="grid gap-4">
      <FormSection
        title="Plan"
        icon={CreditCard}
        action={
          can('new subscription') && (
            <Button asChild size="sm" variant="outline">
              <Link to={`/admin/subscriptions/create?customer=${customer.uid}`}>{subscription ? 'Change plan' : 'Assign a plan'}</Link>
            </Button>
          )
        }
      >
        {subscription ? (
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-meta font-medium text-ink-soft">Plan</dt>
              <dd className="text-title font-semibold text-ink">{subscription.plan ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-meta font-medium text-ink-soft">Status</dt>
              <dd className="mt-1">{status && <StatusPill tone={status.tone}>{status.label}</StatusPill>}</dd>
            </div>
            <div>
              <dt className="text-meta font-medium text-ink-soft">Current period ends</dt>
              <dd className="text-body text-ink">{formatEndDate(subscription.ends_at)}</dd>
            </div>
            {can('view subscription') && (
              <div className="sm:col-span-3">
                <Link to={`/admin/subscriptions/${subscription.uid}/logs`} className="text-meta font-medium text-ink-muted underline hover:text-ink">
                  See the plan’s history and payments
                </Link>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-body text-ink-muted">No plan. They cannot send messages until they have one.</p>
        )}
      </FormSection>
      <UnitsSection customer={customer} />
    </div>
  )
}

function UnitsSection({ customer }: { customer: CustomerDetail }) {
  const can = useCan()
  const [units, setUnits] = useState('')
  const change = useApiAction((action: 'add' | 'remove') => ['post', `/admin/customers/${customer.uid}/units`, { action, units: Number(units) }], ['admin'])
  const unlimited = customer.sms_unit === '-1'
  const valid = /^\d+$/.test(units) && Number(units) > 0
  const blocked = unlimited ? 'They have unlimited units.' : !customer.subscription?.active ? 'Units can only change while they have an active plan.' : null

  const run = (action: 'add' | 'remove') => change.mutate(action, toastHandlers(() => setUnits('')))

  return (
    <FormSection title="SMS units" description={`Balance: ${unitsLabel(customer.sms_unit, formatNumber)}${unlimited ? '' : ' units'}.`}>
      {blocked ? (
        <p className="text-body text-ink-muted">{blocked}</p>
      ) : can('edit customer') ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1.5">
            <Label htmlFor="units" className="text-body font-semibold text-ink">
              Units
            </Label>
            <Input id="units" inputMode="numeric" value={units} onChange={(event) => setUnits(event.target.value.replace(/\D/g, ''))} className="h-10 w-40" placeholder="e.g. 1000" />
          </div>
          <Button type="button" disabled={!valid || change.isPending} onClick={() => run('add')}>
            <Plus />
            Add
          </Button>
          <Button type="button" variant="outline" disabled={!valid || change.isPending} onClick={() => run('remove')}>
            <Minus />
            Remove
          </Button>
          <p className="basis-full text-meta text-ink-soft">Each change is recorded in the plan’s history.</p>
        </div>
      ) : null}
    </FormSection>
  )
}

// ── Sending ─────────────────────────────────────────────────────────────────

function SendingTab({ customer, options }: { customer: CustomerDetail; options: CustomerOptions }) {
  const can = useCan()
  const canEdit = can('edit customer')
  const [server, setServer] = useState('')
  const add = useApiAction((id: string) => ['post', `/admin/customers/${customer.uid}/sending-servers`, { sending_servers: [Number(id)] }], ['admin'])
  const remove = useApiAction((id: string) => ['delete', `/admin/customers/${customer.uid}/sending-servers/${id}`], ['admin'])
  const assigned = new Set(customer.sending_servers.map((item) => item.value))
  const available = options.sending_servers.filter((item) => !assigned.has(item.value))

  return (
    <div className="grid gap-4">
      <FormSection title="Their own sending servers" icon={Server} description="Servers this customer may pick for API and their own sending, besides the plan’s.">
        {customer.sending_servers.length === 0 ? (
          <p className="text-body text-ink-muted">None. They use the servers of their plan.</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {customer.sending_servers.map((item) => (
              <li key={item.value} className="flex items-center gap-3 px-3 py-2">
                <span className="flex-1 text-body text-ink">{item.label}</span>
                {canEdit && (
                  <ConfirmButton
                    title={`Remove ${item.label}?`}
                    description="They can no longer choose this server."
                    pending={remove.isPending}
                    onConfirm={(close) => remove.mutate(item.value, toastHandlers(close))}
                  >
                    Remove
                  </ConfirmButton>
                )}
              </li>
            ))}
          </ul>
        )}
        {canEdit && available.length > 0 && (
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <div className="grid min-w-64 flex-1 gap-1.5 sm:max-w-sm">
              <Label htmlFor="server" className="text-body font-semibold text-ink">
                Add a server
              </Label>
              <Select value={server} onValueChange={setServer}>
                <SelectTrigger id="server" className={cn(fieldControl, 'w-full', !server && 'text-ink-soft')}>
                  <SelectValue placeholder="Choose…" />
                </SelectTrigger>
                <SelectContent>
                  {available.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="button" disabled={!server || add.isPending} onClick={() => add.mutate(server, toastHandlers(() => setServer('')))}>
              <Plus />
              Add
            </Button>
          </div>
        )}
      </FormSection>

      {options.dlt && <DltSection customer={customer} />}

      <FormSection title="Webhook" icon={Webhook} description="Where delivery reports for their API messages are posted. They set it in Developers.">
        <p className="text-body break-all text-ink">{customer.webhook_url || <span className="text-ink-muted">Not set.</span>}</p>
        <p className="mt-2 text-meta text-ink-soft">API token {customer.api_token_set ? 'created' : 'not created yet'}.</p>
      </FormSection>
    </div>
  )
}

function DltSection({ customer }: { customer: CustomerDetail }) {
  const save = useApiAction((body: { dlt_entity_id: string; dlt_telemarketer_id: string }) => ['put', `/admin/customers/${customer.uid}/dlt`, body], ['admin'])
  const form = useForm({ defaultValues: { dlt_entity_id: customer.dlt_entity_id ?? '', dlt_telemarketer_id: customer.dlt_telemarketer_id ?? '' } })
  const submit = form.handleSubmit((values) => save.mutate(values, toastHandlers(() => form.reset(values))))
  return (
    <form onSubmit={submit} noValidate>
      <FormSection title="DLT registration" description="India’s TRAI DLT: needed to send to Indian numbers.">
        <FormGrid columns={2}>
          <TextField control={form.control} name="dlt_entity_id" label="Entity ID" />
          <TextField control={form.control} name="dlt_telemarketer_id" label="Telemarketer ID" />
        </FormGrid>
        <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}
