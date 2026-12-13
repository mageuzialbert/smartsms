import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { FolderPlus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions, FormAlert, FormSection, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'

import { useCreateGroup } from './api'

const schema = z.object({
  name: z.string().trim().min(1, 'Give the group a name').max(191, 'Use at most 191 characters'),
})

type Values = z.infer<typeof schema>

/** /contacts/create: a new, empty group. Its fields and settings are set on the group page. */
export function GroupCreatePage() {
  const navigate = useNavigate()
  const create = useCreateGroup()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: '' } })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    create.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate(`/contacts/${result.data.uid}/show`)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <>
      <PageHeader eyebrow="Contacts" title="New group" />
      <form onSubmit={submit} noValidate className="mx-auto grid max-w-3xl gap-4">
        <FormAlert message={formError} />
        <FormSection
          title="Group"
          icon={FolderPlus}
          description="A group starts with phone, first name and last name fields. Add more fields, keywords and messages after it is created."
        >
          <TextField control={form.control} name="name" label="Name" required autoFocus placeholder="e.g. Loyal customers" />
        </FormSection>
        <FormActions cancelTo="/contacts" submitting={create.isPending} submitLabel="Create group" />
      </form>
    </>
  )
}
