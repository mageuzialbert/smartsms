import { useState } from 'react'
import { BadgeCheck, Calculator, CreditCard, Gauge, Loader2, Plus, Settings2, Trash2 } from 'lucide-react'
import { useFieldArray, useForm, useWatch, type Control } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { FormActions, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextareaField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { PageTabs } from '@/components/page-tabs'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatNumber } from '@/lib/format'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet } from '@/lib/resource'

import {
  BILLING_CYCLES,
  FREQUENCY_UNITS,
  formatPrice,
  PLAN_LIMITS,
  PLAN_SWITCHES,
  tierProblems,
  unitsForAmount,
  type CreditTier,
  type PlanDetail,
  type PlanLimit,
  type PlanOptions,
  type PlanSwitch,
} from '../api'
import { CoverageEditor } from '../coverage/coverage-editor'

function Panel({ query }: { query: { isLoading: boolean; error: unknown; refetch: () => unknown } }) {
  if (query.isLoading) return <PageSkeleton />
  if (query.error)
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </div>
    )
  return null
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

// ── New plan ────────────────────────────────────────────────────────────────

/** /admin/plans/create (Blade: admin/plans/create): the general details; the rest is set on the plan's page. */
export function PlanCreatePage() {
  const options = useApiGet<PlanOptions>('/admin/plans/options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Plans" title="New plan" />
      <Panel query={options} />
      {options.data && <GeneralForm options={options.data} />}
    </>
  )
}

// ── Plan page ───────────────────────────────────────────────────────────────

/** /admin/plans/:uid/show (Blade: admin/plans/edit): every setting of one plan, in tabs. */
export function PlanPage() {
  const { uid = '' } = useParams()
  const can = useCan()
  const plan = useApiGet<PlanDetail>(`/admin/plans/${uid}`)
  const options = useApiGet<PlanOptions>('/admin/plans/options', undefined, { staleTime: 60_000 })
  const data = plan.data

  return (
    <>
      <PageHeader
        eyebrow="Plans"
        title={data?.name ?? 'Plan'}
        description={
          data && (
            <span className="inline-flex flex-wrap items-center gap-2">
              <StatusPill tone={data.status ? 'success' : 'neutral'}>{data.status ? 'On sale' : 'Off sale'}</StatusPill>
              {data.price_label} · {data.billing} · {formatNumber(data.customers)} {data.customers === 1 ? 'customer' : 'customers'}
            </span>
          )
        }
      />
      <Panel query={plan.error ? plan : options} />
      {data && options.data && (
        <PageTabs
          tabs={[
            { value: 'general', label: 'General', content: <GeneralForm options={options.data} plan={data} /> },
            { value: 'features', label: 'Features', content: <FeaturesForm plan={data} /> },
            { value: 'speed', label: 'Sending speed', content: <SpeedForm plan={data} options={options.data} /> },
            { value: 'sender-id', label: 'Sender ID', content: <SenderIdForm plan={data} options={options.data} /> },
            {
              value: 'pricing',
              label: 'Countries',
              content: <CoverageEditor path={`/admin/plans/${data.uid}/coverage`} canEdit={can('manage plans')} scope="plan" />,
            },
            { value: 'top-up', label: 'Top-up prices', content: <CreditPricesForm plan={data} options={options.data} /> },
          ]}
        />
      )}
    </>
  )
}

// ── General ─────────────────────────────────────────────────────────────────

interface GeneralValues {
  name: string
  description: string
  price: string
  currency_id: string
  billing_cycle: string
  frequency_amount: string
  frequency_unit: string
  is_popular: boolean
  show_in_customer: boolean
  tax_billing_required: boolean
  is_dlt: boolean
}

function GeneralForm({ options, plan }: { options: PlanOptions; plan?: PlanDetail }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction<GeneralValues, { uid: string }>((body) => (plan ? ['patch', `/admin/plans/${plan.uid}`, body] : ['post', '/admin/plans', body]), ['admin'])
  const form = useForm<GeneralValues>({
    defaultValues: {
      name: plan?.name ?? '',
      description: plan?.description ?? '',
      price: plan?.price ?? '',
      currency_id: plan?.currency_id ?? options.currencies[0]?.value ?? '',
      billing_cycle: plan?.billing_cycle ?? 'monthly',
      frequency_amount: plan?.frequency_amount ?? '1',
      frequency_unit: plan?.frequency_unit ?? 'month',
      is_popular: plan?.is_popular ?? false,
      show_in_customer: plan?.show_in_customer ?? true,
      tax_billing_required: plan?.tax_billing_required ?? false,
      is_dlt: plan?.is_dlt ?? false,
    },
  })
  const cycle = useWatch({ control: form.control, name: 'billing_cycle' })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        if (plan) form.reset(values)
        else navigate(result.data ? `/admin/plans/${result.data.uid}/show?tab=pricing` : '/admin/plans')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className={plan ? 'grid gap-4' : 'mx-auto grid max-w-4xl gap-4'}>
      <FormAlert message={formError} />
      <FormSection title="Plan" icon={CreditCard} description={plan ? undefined : 'A new plan starts off sale. Add the countries it sends to, then put it on sale.'}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="name" label="Name" required className="sm:col-span-2" />
          <TextField control={form.control} name="price" label="Price" required inputMode="decimal" />
          <SelectField control={form.control} name="currency_id" label="Currency" required options={options.currencies} />
          <SelectField control={form.control} name="billing_cycle" label="Renews" required options={BILLING_CYCLES} />
          {cycle === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <TextField control={form.control} name="frequency_amount" label="Every" required inputMode="numeric" />
              <SelectField control={form.control} name="frequency_unit" label="Unit" required options={FREQUENCY_UNITS} />
            </div>
          )}
          <TextareaField control={form.control} name="description" label="Description" rows={3} className="sm:col-span-2" />
        </FormGrid>
      </FormSection>
      <FormSection title="Options">
        <div className="grid gap-4 sm:grid-cols-2">
          <SwitchField control={form.control} name="show_in_customer" label="Customers can buy it" description="Off: only an admin can assign it." />
          <SwitchField control={form.control} name="is_popular" label="Mark as popular" description="Highlighted on the plans page. One plan at a time." />
          <SwitchField control={form.control} name="tax_billing_required" label="Ask for billing details" description="Customers enter tax and address details before paying." />
          <SwitchField control={form.control} name="is_dlt" label="India DLT plan" description="Messages need DLT templates." />
        </div>
        {plan && <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />}
      </FormSection>
      {!plan && <FormActions cancelTo="/admin/plans" submitting={save.isPending} submitLabel="Add plan" />}
    </form>
  )
}

// ── Features ────────────────────────────────────────────────────────────────

const LIMIT_LABELS: Record<PlanLimit, { label: string; unit: string }> = {
  sms_max: { label: 'SMS units included', unit: 'units' },
  list_max: { label: 'Contact groups', unit: 'groups' },
  subscriber_max: { label: 'Contacts in all', unit: 'contacts' },
  subscriber_per_list_max: { label: 'Contacts per group', unit: 'contacts' },
  segment_per_list_max: { label: 'Segments per group', unit: 'segments' },
}

const SWITCH_LABELS: Record<PlanSwitch, string> = {
  list_import: 'Can import contacts',
  list_export: 'Can export contacts',
  api_access: 'Can use the API',
  create_sub_account: 'Can create sub-accounts',
  delete_sms_history: 'Can delete message history',
  add_previous_balance: 'Keep unused units when the plan renews',
  sender_id_verification: 'Sender IDs need approval',
  send_spam_message: 'Can send messages with spam words',
}

type FeatureValues = Record<PlanLimit, string> & Record<`${PlanLimit}_unlimited`, boolean> & Record<PlanSwitch, boolean>

function FeaturesForm({ plan }: { plan: PlanDetail }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Record<string, unknown>) => ['put', `/admin/plans/${plan.uid}/features`, body], ['admin'])
  const defaults = {} as Record<string, unknown>
  for (const key of PLAN_LIMITS) {
    defaults[key] = plan.features[key] === '-1' ? '' : plan.features[key]
    defaults[`${key}_unlimited`] = plan.features[key] === '-1'
  }
  for (const key of PLAN_SWITCHES) defaults[key] = plan.features[key]
  const form = useForm<FeatureValues>({ defaultValues: defaults as FeatureValues })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body: Record<string, unknown> = {}
    for (const key of PLAN_LIMITS) body[key] = values[`${key}_unlimited`] ? -1 : values[key] === '' ? null : Number(values[key])
    for (const key of PLAN_SWITCHES) body[key] = values[key]
    save.mutate(body, {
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
      <FormSection title="Limits" icon={Gauge} description="What a customer on this plan gets.">
        <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
          {PLAN_LIMITS.map((key) => (
            <LimitField key={key} control={form.control} name={key} label={LIMIT_LABELS[key].label} />
          ))}
        </div>
      </FormSection>
      <FormSection title="Customers on this plan">
        <div className="grid gap-4 sm:grid-cols-2">
          {PLAN_SWITCHES.map((key) => (
            <SwitchField key={key} control={form.control} name={key} label={SWITCH_LABELS[key]} />
          ))}
        </div>
        <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

function LimitField({ control, name, label }: { control: Control<FeatureValues>; name: PlanLimit; label: string }) {
  const unlimited = useWatch({ control, name: `${name}_unlimited` })
  return (
    <div className="grid grid-cols-[1fr_auto] items-end gap-3">
      <TextField control={control} name={name} label={label} inputMode="numeric" disabled={unlimited} placeholder={unlimited ? 'Unlimited' : undefined} required={!unlimited} />
      <SwitchField control={control} name={`${name}_unlimited`} label="Unlimited" className="pb-2" />
    </div>
  )
}

// ── Sending speed ───────────────────────────────────────────────────────────

interface SpeedValues {
  sending_limit: string
  sending_quota: string
  sending_quota_time: string
  sending_quota_time_unit: string
  max_process: string
}

function SpeedForm({ plan, options }: { plan: PlanDetail; options: PlanOptions }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: SpeedValues) => ['put', `/admin/plans/${plan.uid}/speed`, body], ['admin'])
  const form = useForm<SpeedValues>({ defaultValues: { ...plan.speed, sending_limit: plan.speed.sending_limit === 'other' ? 'custom' : plan.speed.sending_limit } })
  const limit = useWatch({ control: form.control, name: 'sending_limit' })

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
      <FormSection title="Sending speed" icon={Gauge} description="How fast campaigns of customers on this plan are sent.">
        <FormAlert message={formError} />
        <FormGrid columns={2}>
          <SelectField control={form.control} name="sending_limit" label="Speed" required options={[...options.sending_limits, { value: 'custom', label: 'Custom' }]} />
          <TextField control={form.control} name="max_process" label="Parallel processes" required inputMode="numeric" description="1 to 10. More sends faster and loads the server more." />
          {limit === 'custom' && (
            <div className="grid grid-cols-3 gap-3 sm:col-span-2">
              <TextField control={form.control} name="sending_quota" label="Messages" required inputMode="numeric" />
              <TextField control={form.control} name="sending_quota_time" label="Every" required inputMode="numeric" />
              <SelectField
                control={form.control}
                name="sending_quota_time_unit"
                label="Unit"
                required
                options={[
                  { value: 'minute', label: 'Minutes' },
                  { value: 'hour', label: 'Hours' },
                  { value: 'day', label: 'Days' },
                ]}
              />
            </div>
          )}
        </FormGrid>
        <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── Sender ID ───────────────────────────────────────────────────────────────

interface SenderIdValues {
  sender_id: string
  sender_id_price: string
  sender_id_billing_cycle: string
  sender_id_frequency_amount: string
  sender_id_frequency_unit: string
}

function SenderIdForm({ plan, options }: { plan: PlanDetail; options: PlanOptions }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: SenderIdValues) => ['put', `/admin/plans/${plan.uid}/sender-id`, body], ['admin'])
  const current = plan.sender_id
  const form = useForm<SenderIdValues>({
    defaultValues: {
      sender_id: current.sender_id ?? '',
      sender_id_price: current.sender_id_price ?? '',
      sender_id_billing_cycle: current.sender_id_billing_cycle ?? '',
      sender_id_frequency_amount: current.sender_id_frequency_amount ?? '',
      sender_id_frequency_unit: current.sender_id_frequency_unit ?? '',
    },
  })
  const cycle = useWatch({ control: form.control, name: 'sender_id_billing_cycle' })
  const currency = options.currencies.find((item) => item.value === plan.currency_id)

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
      <FormSection
        title="Sender ID"
        icon={BadgeCheck}
        description="A sender ID given to customers who buy this plan, and the price of the sender IDs they request."
      >
        <FormAlert message={formError} />
        <FormGrid columns={2}>
          <TextField control={form.control} name="sender_id" label="Sender ID included" maxLength={11} description="Up to 11 letters or digits. Leave empty for none." />
          <TextField
            control={form.control}
            name="sender_id_price"
            label="Price of a requested sender ID"
            inputMode="decimal"
            description={currency ? `In ${currency.label}.` : undefined}
          />
          <SelectField control={form.control} name="sender_id_billing_cycle" label="Sender ID renews" options={BILLING_CYCLES} noneLabel="Not set" />
          {cycle === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <TextField control={form.control} name="sender_id_frequency_amount" label="Every" required inputMode="numeric" />
              <SelectField control={form.control} name="sender_id_frequency_unit" label="Unit" required options={FREQUENCY_UNITS} />
            </div>
          )}
        </FormGrid>
        <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}

// ── Top-up prices ───────────────────────────────────────────────────────────

function CreditPricesForm({ plan, options }: { plan: PlanDetail; options: PlanOptions }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((tiers: CreditTier[]) => ['put', `/admin/plans/${plan.uid}/credit-prices`, { tiers }], ['admin'])
  const form = useForm<{ tiers: CreditTier[] }>({ defaultValues: { tiers: plan.credit_prices } })
  const tiers = useFieldArray({ control: form.control, name: 'tiers', keyName: 'key' })
  const values = useWatch({ control: form.control, name: 'tiers' })
  const format = options.currencies.find((item) => item.value === plan.currency_id)?.format ?? '{PRICE}'

  const submit = form.handleSubmit((data) => {
    setFormError(null)
    const problems = tierProblems(data.tiers)
    if (problems.length > 0) {
      setFormError(problems.join(' '))
      return
    }
    save.mutate(data.tiers, {
      onSuccess: (result) => {
        toast.success(result.message)
        form.reset(data)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <form onSubmit={submit} noValidate>
        <FormSection
          title="Top-up prices"
          icon={Settings2}
          description="Customers on this plan buy extra units at these prices. The amount they pay picks the row."
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => tiers.append({ unit_from: '', unit_to: '', per_credit_cost: '' })}>
              <Plus />
              Add row
            </Button>
          }
        >
          <FormAlert message={formError} />
          {tiers.fields.length === 0 ? (
            <p className="py-6 text-center text-body text-ink-muted">No price yet: customers on this plan cannot top up.</p>
          ) : (
            <div className="grid gap-3">
              <div className="hidden grid-cols-[1fr_1fr_1fr_auto] gap-3 text-meta font-semibold text-ink-muted sm:grid">
                <span>Amount from</span>
                <span>Amount to</span>
                <span>Price per unit</span>
                <span className="w-9" />
              </div>
              {tiers.fields.map((field, index) => (
                <div key={field.key} className="grid grid-cols-[1fr_1fr_1fr_auto] items-start gap-3">
                  <TextField control={form.control} name={`tiers.${index}.unit_from`} label={`Row ${index + 1} amount from`} inputMode="numeric" required className="[&_label]:sr-only" />
                  <TextField control={form.control} name={`tiers.${index}.unit_to`} label={`Row ${index + 1} amount to`} inputMode="numeric" required className="[&_label]:sr-only" />
                  <TextField control={form.control} name={`tiers.${index}.per_credit_cost`} label={`Row ${index + 1} price per unit`} inputMode="decimal" required className="[&_label]:sr-only" />
                  <Button type="button" size="icon" variant="ghost" aria-label={`Remove row ${index + 1}`} onClick={() => tiers.remove(index)} className="mt-0.5">
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <SaveRow pending={save.isPending} disabled={!form.formState.isDirty} />
        </FormSection>
      </form>
      <TopUpCalculator tiers={values} format={format} />
    </div>
  )
}

function TopUpCalculator({ tiers, format }: { tiers: CreditTier[]; format: string }) {
  const [amount, setAmount] = useState('')
  const result = unitsForAmount(tiers, Number(amount))
  return (
    <FormSection title="Try it" icon={Calculator} description="What a top-up buys with the prices on the left, saved or not.">
      <div className="grid gap-1.5">
        <Label htmlFor="calc-amount" className="text-body font-semibold text-ink">
          Customer pays
        </Label>
        <Input id="calc-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="h-10" placeholder="e.g. 10000" />
      </div>
      <p className="mt-4 text-body text-ink" aria-live="polite">
        {!amount ? (
          <span className="text-ink-muted">Enter an amount.</span>
        ) : result ? (
          <>
            <strong className="text-figure font-extrabold tabular-nums">{formatNumber(result.units)}</strong> units at {formatPrice(format, result.perUnit)} each
          </>
        ) : (
          <span className="text-warning">No row covers {formatPrice(format, Number(amount) || 0)}.</span>
        )}
      </p>
    </FormSection>
  )
}
