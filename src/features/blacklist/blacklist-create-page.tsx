import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Ban } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions, FormAlert, FormGrid, FormSection, SelectField, TextareaField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { DELIMITER_OPTIONS } from '@/features/contacts/api'
import { blacklistNumbers, type Delimiter } from '@/features/contacts/helpers'
import { plural } from '@/lib/format'

import { useAddToBlacklist } from './api'

const schema = z.object({
  numbers: z.string().trim().min(1, 'Enter at least one number'),
  delimiter: z.enum([',', ';', '|', 'tab', 'new_line']),
  reason: z.string().trim().max(500, 'Use at most 500 characters'),
})

type Values = z.infer<typeof schema>

/** /blacklists/create: add one or more numbers to the blacklist. */
export function BlacklistCreatePage() {
  const navigate = useNavigate()
  const add = useAddToBlacklist()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { numbers: '', delimiter: 'new_line', reason: '' } })
  const [numbers, delimiter] = useWatch({ control: form.control, name: ['numbers', 'delimiter'] })
  const count = blacklistNumbers(numbers, delimiter as Delimiter).length

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    add.mutate(
      { numbers: values.numbers, delimiter: values.delimiter, reason: values.reason || null },
      {
        onSuccess: (result) => {
          toast.success(`${result.message} (${plural(result.count, 'number')})`)
          navigate('/blacklists')
        },
        onError: (error) => setFormError(applyServerErrors(form, error)),
      },
    )
  })

  return (
    <>
      <PageHeader eyebrow="Blacklist" title="Add numbers" />
      <form onSubmit={submit} noValidate className="mx-auto grid max-w-3xl gap-4">
        <FormAlert message={formError} />
        <FormSection
          title="Numbers"
          icon={Ban}
          description="Blacklisted numbers get none of your messages and are unsubscribed from your groups."
        >
          <div className="grid gap-5">
            <FormGrid columns={2}>
              <SelectField control={form.control} name="delimiter" label="Numbers are separated by" options={DELIMITER_OPTIONS} />
            </FormGrid>
            <TextareaField
              control={form.control}
              name="numbers"
              label="Numbers"
              required
              rows={8}
              placeholder={'255712345678\n255754000111'}
              description={`With country code, digits only. ${plural(count, 'valid number')} entered.`}
            />
            <TextField control={form.control} name="reason" label="Reason" placeholder="e.g. Asked to stop" description="Optional; only you see it." />
          </div>
        </FormSection>
        <FormActions cancelTo="/blacklists" submitting={add.isPending} submitLabel="Add to blacklist" />
      </form>
    </>
  )
}
