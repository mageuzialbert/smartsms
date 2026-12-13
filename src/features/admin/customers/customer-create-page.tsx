import { useState } from 'react'
import { KeyRound, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { ComboboxField, FormActions, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { useSession } from '@/features/auth/session'
import { useApiAction, useApiGet } from '@/lib/resource'
import { TIMEZONES } from '@/lib/timezones'

import type { CustomerOptions } from '../api'

interface Values {
  first_name: string
  last_name: string
  email: string
  phone: string
  password: string
  password_confirmation: string
  timezone: string
  locale: string
  status: boolean
  welcome_message: boolean
}

/** /admin/customers/create (Blade: admin/customer/create). */
export function CustomerCreatePage() {
  const options = useApiGet<CustomerOptions>('/admin/customers/options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Customers" title="New customer" />
      {options.isLoading && <PageSkeleton />}
      {options.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={options.error} onRetry={() => options.refetch()} />
        </div>
      )}
      {options.data && <CustomerCreateForm options={options.data} />}
    </>
  )
}

function CustomerCreateForm({ options }: { options: CustomerOptions }) {
  const session = useSession()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction<Values, { uid: string }>((body) => ['post', '/admin/customers', body], ['admin'])
  const form = useForm<Values>({
    defaultValues: {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      password: '',
      password_confirmation: '',
      timezone: session.user.timezone ?? 'UTC',
      locale: options.languages[0]?.value ?? 'en',
      status: true,
      welcome_message: true,
    },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate(result.data ? `/admin/customers/${result.data.uid}/show` : '/admin/customers')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      <FormSection title="Who" icon={UserRound}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="first_name" label="First name" required autoComplete="off" />
          <TextField control={form.control} name="last_name" label="Last name" autoComplete="off" />
          <TextField control={form.control} name="email" label="Email" type="email" required autoComplete="off" />
          <TextField control={form.control} name="phone" label="Phone" required inputMode="tel" description="Digits only, with the country code." />
          <ComboboxField control={form.control} name="timezone" label="Time zone" required options={TIMEZONES} clearable={false} />
          <SelectField control={form.control} name="locale" label="Language" required options={options.languages} />
        </FormGrid>
      </FormSection>
      <FormSection title="Sign-in" icon={KeyRound}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="password" label="Password" type="password" required autoComplete="new-password" />
          <TextField control={form.control} name="password_confirmation" label="Repeat password" type="password" required autoComplete="new-password" />
          <SwitchField control={form.control} name="status" label="Can sign in" description="Turn off to create the account disabled." />
          <SwitchField control={form.control} name="welcome_message" label="Send a welcome email" description="With the sign-in address and password." />
        </FormGrid>
      </FormSection>
      <FormActions cancelTo="/admin/customers" submitting={save.isPending} submitLabel="Add customer" />
    </form>
  )
}
