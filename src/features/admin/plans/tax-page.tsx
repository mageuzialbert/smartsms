import { useState } from 'react'
import { Globe2, Loader2, Percent, Plus, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ComboboxField, FormAlert, FormGrid, FormSection, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { useApiAction, useApiGet, type ActionResult } from '@/lib/resource'

import type { TaxSettings } from '../api'

/** /admin/tax/settings (Blade: admin/taxes/settings): tax added to invoices, by country. */
export function TaxPage() {
  const tax = useApiGet<TaxSettings>('/admin/tax')
  return (
    <>
      <PageHeader eyebrow="Plans" title="Tax" />
      {tax.isLoading && <PageSkeleton />}
      {tax.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={tax.error} onRetry={() => tax.refetch()} />
        </div>
      )}
      {tax.data && (
        <div className="mx-auto grid max-w-4xl gap-4">
          <GeneralForm settings={tax.data} />
          <Countries settings={tax.data} />
        </div>
      )}
    </>
  )
}

/** Put the settings the server sent back in the page's cache. */
function useStoreSettings() {
  const queryClient = useQueryClient()
  return (result: ActionResult<TaxSettings>) => {
    if (result.data) queryClient.setQueryData(['admin', 'get', '/admin/tax', null], result.data)
  }
}

function GeneralForm({ settings }: { settings: TaxSettings }) {
  const store = useStoreSettings()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction<{ enabled: boolean; default_rate: string }, TaxSettings>((body) => ['put', '/admin/tax', body], [])
  const form = useForm({ defaultValues: { enabled: settings.enabled, default_rate: settings.default_rate } })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        store(result)
        form.reset(values)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate>
      <FormSection title="Tax on invoices" icon={Percent}>
        <FormAlert message={formError} />
        <FormGrid columns={2}>
          <SwitchField control={form.control} name="enabled" label="Add tax" description="Off: invoices have no tax." />
          <TextField control={form.control} name="default_rate" label="Rate (%)" required inputMode="decimal" description="For every country without its own rate below." />
        </FormGrid>
        <div className="mt-6 flex justify-end">
          <Button type="submit" disabled={save.isPending || !form.formState.isDirty} className="min-w-32">
            {save.isPending && <Loader2 className="animate-spin" />}
            Save changes
          </Button>
        </div>
      </FormSection>
    </form>
  )
}

function Countries({ settings }: { settings: TaxSettings }) {
  const store = useStoreSettings()
  const add = useApiAction<{ country_id: string; rate: string }, TaxSettings>((body) => ['post', '/admin/tax/countries', body], [])
  const remove = useApiAction<string, TaxSettings>((code) => ['delete', `/admin/tax/countries/${code}`], [])
  const form = useForm({ defaultValues: { country_id: '', rate: '' } })
  const [formError, setFormError] = useState<string | null>(null)

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    add.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        store(result)
        form.reset({ country_id: '', rate: '' })
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <FormSection title="Rates by country" icon={Globe2} description="Customers billed in these countries pay this rate instead.">
      {settings.countries.length === 0 ? (
        <p className="text-body text-ink-muted">None: every country pays the rate above.</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {settings.countries.map((item) => (
            <CountryRate
              key={item.code}
              item={item}
              pending={remove.isPending}
              onRemove={() =>
                remove.mutate(item.code, {
                  onSuccess: (result) => {
                    toast.success(result.message)
                    store(result)
                  },
                  onError: (error) => toast.error(errorMessage(error)),
                })
              }
            />
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate className="mt-5 grid gap-3">
        <FormAlert message={formError} />
        <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
          <ComboboxField control={form.control} name="country_id" label="Country" required options={settings.options} />
          <TextField control={form.control} name="rate" label="Rate (%)" required inputMode="decimal" />
          <Button type="submit" disabled={add.isPending} className="sm:mt-7">
            {add.isPending ? <Loader2 className="animate-spin" /> : <Plus />}
            Set rate
          </Button>
        </div>
      </form>
    </FormSection>
  )
}

function CountryRate({ item, onRemove, pending }: { item: TaxSettings['countries'][number]; onRemove: () => void; pending: boolean }) {
  return (
    <li className="flex items-center gap-3 px-3 py-2">
      <span className="flex-1 text-body text-ink">
        {item.name} <span className="text-meta text-ink-soft">{item.code}</span>
      </span>
      <span className="text-body font-semibold text-ink tabular-nums">{item.rate}%</span>
      <Button type="button" size="icon" variant="ghost" aria-label={`Remove the rate for ${item.name}`} disabled={pending} onClick={onRemove}>
        <Trash2 />
      </Button>
    </li>
  )
}
