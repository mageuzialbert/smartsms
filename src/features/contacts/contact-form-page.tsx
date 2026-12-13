import { useState, type FormEvent } from 'react'
import { UserRound } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'

import { FormActions, FormAlert, FormGrid, FormSection, RequiredMark, fieldControl } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

import { contactName, useContact, useGroup, useSaveContact, type ContactRow, type GroupDetail, type GroupField } from './api'

/**
 * /contacts/:uid/create and /contacts/:uid/edit?contact_id=…: one contact's
 * fields, built from the group's field list (Blade: contactGroups create/edit contact).
 */
export function ContactFormPage() {
  const { uid = '' } = useParams()
  const [params] = useSearchParams()
  const contactUid = params.get('contact_id')
  const group = useGroup(uid)
  const contact = useContact(uid, contactUid)

  if (group.isLoading || (contactUid && contact.isLoading)) return <PageSkeleton />
  const error = group.error ?? contact.error
  if (error || !group.data || (contactUid && !contact.data)) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={error} onRetry={() => (group.error ? group.refetch() : contact.refetch())} />
      </div>
    )
  }
  // A new key per contact gives the form fresh default values.
  return <ContactForm key={contactUid ?? 'new'} group={group.data} contact={contact.data ?? null} />
}

/** The HTML input for a field type. */
function inputType(type: string): string {
  if (type === 'number') return 'number'
  if (type === 'date') return 'date'
  if (type === 'datetime') return 'datetime-local'
  return 'text'
}

function ContactForm({ group, contact }: { group: GroupDetail; contact: ContactRow | null }) {
  const navigate = useNavigate()
  const save = useSaveContact(group.uid, contact?.uid ?? null)
  const [formError, setFormError] = useState<string | null>(null)
  // Phone first, then the rest in the group's order.
  const fields = [...group.fields].sort((a, b) => Number(b.is_phone) - Number(a.is_phone))
  const empty = Object.fromEntries(fields.map((field) => [field.tag, contact ? '' : (field.default_value ?? '')]))
  const form = useForm<Record<string, string>>({
    defaultValues: contact ? { ...empty, ...contact.values, PHONE: contact.phone } : empty,
  })
  const backTo = `/contacts/${group.uid}/show`

  /** "Add and add another" (data-another) stays on the page for the next contact. */
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null
    const another = submitter?.dataset.another === 'true' && !contact
    void form.handleSubmit((values) => {
      setFormError(null)
      save.mutate(values, {
        onSuccess: (result) => {
          toast.success(result.message)
          if (another) {
            form.reset(empty)
            form.setFocus('PHONE')
          } else {
            navigate(backTo)
          }
        },
        onError: (error) => setFormError(applyServerErrors(form, error)),
      })
    })(event)
  }

  const title = contact ? contactName(contact) : 'Add contact'

  return (
    <>
      <PageHeader eyebrow={group.name} title={title} />
      <form onSubmit={onSubmit} noValidate className="mx-auto grid max-w-4xl gap-4">
        <FormAlert message={formError} />
        <FormSection
          title={contact ? 'Contact' : 'New contact'}
          icon={UserRound}
          description={contact ? `In ${group.name}.` : `Added to ${group.name} as subscribed.`}
        >
          <FormGrid columns={2}>
            {fields.map((field) => (
              <ContactField key={field.uid} field={field} control={form.control} />
            ))}
          </FormGrid>
        </FormSection>
        <FormActions
          cancelTo={backTo}
          submitting={save.isPending}
          submitLabel={contact ? 'Save contact' : 'Add contact'}
          secondary={
            contact ? undefined : (
              <button
                type="submit"
                data-another="true"
                disabled={save.isPending}
                className="h-10 rounded-xl px-4 text-body font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-50"
              >
                Add and add another
              </button>
            )
          }
        />
      </form>
    </>
  )
}

function ContactField({ field, control }: { field: GroupField; control: ReturnType<typeof useForm<Record<string, string>>>['control'] }) {
  const id = `contact-${field.tag}`
  const required = field.is_phone || field.required
  return (
    <Controller
      control={control}
      name={field.tag}
      rules={{
        validate: (value) => {
          const text = (value ?? '').trim()
          if (required && !text) return `Enter the ${field.label.toLowerCase()}`
          if (field.is_phone && text && !/^\+?[\d\s()-]{6,20}$/.test(text)) return 'Enter the number with its country code, e.g. 255712345678'
          return true
        },
      }}
      render={({ field: input, fieldState }) => (
        <div className={cn('grid content-start gap-1.5', field.type === 'textarea' && 'sm:col-span-2')}>
          <Label htmlFor={id} className="gap-1 text-body font-semibold text-ink">
            {field.label}
            {required && <RequiredMark />}
          </Label>
          {field.type === 'textarea' ? (
            <Textarea
              id={id}
              {...input}
              value={input.value ?? ''}
              rows={3}
              aria-invalid={fieldState.error ? true : undefined}
              className="rounded-lg border-input bg-card text-emphasis"
            />
          ) : (
            <Input
              id={id}
              {...input}
              value={input.value ?? ''}
              type={field.is_phone ? 'tel' : inputType(field.type)}
              inputMode={field.is_phone ? 'tel' : undefined}
              autoComplete={field.is_phone ? 'tel' : 'off'}
              aria-invalid={fieldState.error ? true : undefined}
              className={fieldControl}
            />
          )}
          {fieldState.error ? (
            <p className="text-meta font-medium text-destructive">{fieldState.error.message}</p>
          ) : (
            field.is_phone && <p className="text-meta text-ink-soft">With the country code, e.g. 255712345678.</p>
          )}
        </div>
      )}
    />
  )
}
