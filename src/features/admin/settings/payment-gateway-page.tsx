import { CreditCard } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { useParams } from 'react-router'

import { FormActions, FormAlert, FormGrid, FormSection, SwitchField, TextField } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useApiGet } from '@/lib/resource'

import { gatewayOptions, secretPlaceholder, type GatewayField, type PaymentGatewayDetail } from './api'
import { useSettingsSave } from './use-settings-save'

interface Values {
  name: string
  is_default: boolean
  options: Record<string, string>
}

/** /admin/payment-gateways/:uid/show (Blade: admin/settings/PaymentMethods/show): one gateway's name and credentials. */
export function PaymentGatewayPage() {
  const { uid = '' } = useParams()
  const query = useApiGet<PaymentGatewayDetail>(`/admin/payment-gateways/${uid}`)

  return (
    <>
      <PageHeader eyebrow="Payment gateways" title={query.data?.name ?? 'Payment gateway'} description="Credentials come from the gateway's merchant dashboard." />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {query.data && <GatewayForm key={query.dataUpdatedAt} gateway={query.data} />}
    </>
  )
}

function GatewayForm({ gateway }: { gateway: PaymentGatewayDetail }) {
  const form = useForm<Values>({
    defaultValues: {
      name: gateway.name,
      is_default: gateway.is_default,
      options: Object.fromEntries(gateway.fields.map((field) => [field.key, field.value ?? ''])),
    },
  })
  const { save, pending, formError } = useSettingsSave<Values, { name: string; is_default: boolean; options: Record<string, string> }>(
    'put',
    `/admin/payment-gateways/${gateway.uid}`,
    form,
  )

  const submit = form.handleSubmit((values) => save({ name: values.name, is_default: values.is_default, options: gatewayOptions(gateway.fields, values.options) }, values))

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="Shown to customers" icon={CreditCard}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="name" label="Name at checkout" required maxLength={191} />
          <SwitchField control={form.control} name="is_default" label="Default gateway" description="Chosen first at checkout." />
        </FormGrid>
      </FormSection>
      {gateway.fields.length > 0 && (
        <FormSection title="Credentials" icon={CreditCard} description="Saved credentials are not shown again. Leave a secret blank to keep it.">
          <FormGrid columns={2}>
            {gateway.fields.map((field) => (
              <GatewayInput key={field.key} field={field} form={form} />
            ))}
          </FormGrid>
        </FormSection>
      )}
      <FormActions cancelTo="/admin/payment-gateways" submitting={pending} submitLabel="Save gateway" disabled={!form.formState.isDirty} />
    </form>
  )
}

function GatewayInput({ field, form }: { field: GatewayField; form: ReturnType<typeof useForm<Values>> }) {
  const id = `gateway-${field.key}`
  return (
    <Controller
      control={form.control}
      name={`options.${field.key}`}
      render={({ field: input, fieldState }) => (
        <div className={field.kind === 'textarea' ? 'grid gap-2 md:col-span-2' : 'grid gap-2'}>
          <Label htmlFor={id} className="gap-1 text-body font-semibold text-ink">
            {field.label}
            {field.required && <span className="text-destructive">*</span>}
          </Label>
          {field.kind === 'select' ? (
            <Select value={input.value || undefined} onValueChange={input.onChange}>
              <SelectTrigger id={id} className="h-10 w-full" aria-invalid={!!fieldState.error}>
                <SelectValue placeholder="Choose…" />
              </SelectTrigger>
              <SelectContent>
                {(field.options ?? []).map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : field.kind === 'textarea' ? (
            <Textarea id={id} rows={5} value={input.value ?? ''} onChange={input.onChange} aria-invalid={!!fieldState.error} />
          ) : (
            <Input
              id={id}
              type={field.kind === 'secret' ? 'password' : field.kind}
              autoComplete={field.kind === 'secret' ? 'new-password' : 'off'}
              placeholder={field.kind === 'secret' ? secretPlaceholder(field.is_set) : undefined}
              value={input.value ?? ''}
              onChange={input.onChange}
              aria-invalid={!!fieldState.error}
              className="h-10"
            />
          )}
          {fieldState.error?.message && <p className="text-meta text-destructive">{fieldState.error.message}</p>}
        </div>
      )}
    />
  )
}
