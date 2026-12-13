import { useState } from 'react'
import { CreditCard } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'

import { ComboboxField, FormActions, FormAlert, FormGrid, FormSection, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import type { FieldOption } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { useApiAction, useApiGet } from '@/lib/resource'

interface Options {
  customers: FieldOption[]
  plans: FieldOption[]
}

interface Values {
  customer: string
  plan: string
  end_period_last_days: string
}

/** /admin/subscriptions/create (Blade: admin/subscriptions/create): put a customer on a plan, replacing their current one. */
export function SubscriptionCreatePage() {
  const options = useApiGet<Options>('/admin/subscriptions/options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Subscriptions" title="Assign a plan" />
      {options.isLoading && <PageSkeleton />}
      {options.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={options.error} onRetry={() => options.refetch()} />
        </div>
      )}
      {options.data && <AssignForm options={options.data} />}
    </>
  )
}

function AssignForm({ options }: { options: Options }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const preset = params.get('customer') ?? ''
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Values) => ['post', '/admin/subscriptions', { ...body, end_period_last_days: Number(body.end_period_last_days) }], ['admin'])
  const form = useForm<Values>({
    defaultValues: { customer: options.customers.some((item) => item.value === preset) ? preset : '', plan: '', end_period_last_days: '10' },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate(preset ? `/admin/customers/${values.customer}/show?tab=plan` : '/admin/subscriptions')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-3xl gap-4">
      <FormAlert message={formError} />
      <FormSection
        title="Plan"
        icon={CreditCard}
        description="The customer’s current plan ends and the new one starts now, without payment. Their units are set to the new plan’s."
      >
        <FormGrid columns={2}>
          <ComboboxField control={form.control} name="customer" label="Customer" required options={options.customers} className="sm:col-span-2" />
          <ComboboxField control={form.control} name="plan" label="Plan" required options={options.plans} />
          <TextField
            control={form.control}
            name="end_period_last_days"
            label="Renewal reminder"
            required
            inputMode="numeric"
            description="Days before the period ends to send the renewal invoice."
          />
        </FormGrid>
      </FormSection>
      <FormActions cancelTo="/admin/subscriptions" submitting={save.isPending} submitLabel="Assign plan" />
    </form>
  )
}
