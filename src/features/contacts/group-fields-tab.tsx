import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ListChecks, Loader2, Lock, Plus, Trash2 } from 'lucide-react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormAlert, FormSection, fieldControl } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

import { useSaveFields, type FieldInput, type GroupDetail } from './api'
import { tagFromLabel } from './helpers'

const TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'datetime', label: 'Date and time' },
  { value: 'textarea', label: 'Long text' },
]

const schema = z.object({
  fields: z.array(
    z.object({
      uid: z.string().nullable(),
      is_phone: z.boolean(),
      label: z.string().trim().min(1, 'Give the field a name').max(191),
      tag: z.string().trim().max(191),
      type: z.string(),
      default_value: z.string().max(191),
      required: z.boolean(),
      visible: z.boolean(),
    }),
  ),
})

type Values = z.infer<typeof schema>

const CELL = 'min-w-0'
const HEAD = 'text-caption font-semibold text-ink-muted'

/** The Fields tab: the group's contact fields (phone always first and required). */
export function GroupFieldsTab({ group }: { group: GroupDetail }) {
  const save = useSaveFields(group.uid)
  const [formError, setFormError] = useState<string | null>(null)
  const toValues = (fields: GroupDetail['fields']): Values => ({
    fields: fields.map((field) => ({
      uid: field.uid,
      is_phone: field.is_phone,
      label: field.label,
      tag: field.tag,
      type: field.type,
      default_value: field.default_value ?? '',
      required: field.required,
      visible: field.visible,
    })),
  })
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(group.fields) })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'fields', keyName: 'key' })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const input: FieldInput[] = values.fields.map((field) => ({
      uid: field.uid,
      label: field.label.trim(),
      tag: field.is_phone ? 'PHONE' : field.tag.trim() || tagFromLabel(field.label),
      type: field.type,
      default_value: field.default_value.trim() || null,
      required: field.is_phone ? true : field.required,
      visible: field.is_phone ? true : field.visible,
    }))
    save.mutate(input, {
      onSuccess: (result) => {
        toast.success(result.message)
        form.reset(toValues(result.data))
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid max-w-5xl gap-4">
      <FormAlert message={formError} />
      <FormSection
        title="Fields"
        icon={ListChecks}
        description={
          <>
            What you keep for each contact. Use a field in campaign messages by its tag, e.g. <code className="text-ink">{'{CITY}'}</code>.
          </>
        }
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              append(
                { uid: null, is_phone: false, label: '', tag: '', type: 'text', default_value: '', required: false, visible: true },
                { shouldFocus: true, focusName: `fields.${fields.length}.label` },
              )
            }
          >
            <Plus />
            Add field
          </Button>
        }
      >
        <div className="hidden gap-3 border-b border-line-soft pb-2 lg:grid lg:grid-cols-[1.3fr_1.1fr_1fr_1fr_auto_auto_auto]">
          <span className={HEAD}>Name</span>
          <span className={HEAD}>Tag</span>
          <span className={HEAD}>Type</span>
          <span className={HEAD}>Default value</span>
          <span className={HEAD}>Required</span>
          <span className={HEAD}>Shown</span>
          <span className="sr-only">Remove</span>
        </div>
        <ul className="divide-y divide-line-soft">
          {fields.map((item, index) => {
            const phone = item.is_phone
            const errors = form.formState.errors.fields?.[index]
            return (
              <li key={item.key} className="grid gap-3 py-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_1.1fr_1fr_1fr_auto_auto_auto] lg:items-start">
                <div className={CELL}>
                  <label className={cn(HEAD, 'mb-1 block lg:sr-only')} htmlFor={`field-${index}-label`}>
                    Name
                  </label>
                  <Controller
                    control={form.control}
                    name={`fields.${index}.label`}
                    render={({ field }) => (
                      <Input
                        {...field}
                        id={`field-${index}-label`}
                        aria-invalid={errors?.label ? true : undefined}
                        className={fieldControl}
                        onBlur={() => {
                          field.onBlur()
                          const tag = form.getValues(`fields.${index}.tag`)
                          if (!phone && !tag) form.setValue(`fields.${index}.tag`, tagFromLabel(field.value))
                        }}
                      />
                    )}
                  />
                  {errors?.label && <p className="mt-1 text-meta font-medium text-destructive">{errors.label.message}</p>}
                </div>
                <div className={CELL}>
                  <label className={cn(HEAD, 'mb-1 block lg:sr-only')} htmlFor={`field-${index}-tag`}>
                    Tag
                  </label>
                  <Controller
                    control={form.control}
                    name={`fields.${index}.tag`}
                    render={({ field }) => (
                      <Input
                        {...field}
                        id={`field-${index}-tag`}
                        readOnly={phone}
                        aria-invalid={errors?.tag ? true : undefined}
                        className={cn(fieldControl, 'font-mono text-body uppercase', phone && 'bg-raised text-ink-muted')}
                        placeholder="CITY"
                      />
                    )}
                  />
                  {errors?.tag && <p className="mt-1 text-meta font-medium text-destructive">{errors.tag.message}</p>}
                </div>
                <div className={CELL}>
                  <span className={cn(HEAD, 'mb-1 block lg:sr-only')}>Type</span>
                  <Controller
                    control={form.control}
                    name={`fields.${index}.type`}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange} disabled={phone}>
                        <SelectTrigger className={cn(fieldControl, 'w-full')} aria-label={`Type of field ${index + 1}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className={CELL}>
                  <label className={cn(HEAD, 'mb-1 block lg:sr-only')} htmlFor={`field-${index}-default`}>
                    Default value
                  </label>
                  <Controller
                    control={form.control}
                    name={`fields.${index}.default_value`}
                    render={({ field }) => <Input {...field} id={`field-${index}-default`} className={fieldControl} />}
                  />
                </div>
                <div className="flex items-center gap-6 sm:col-span-2 lg:contents">
                  <SwitchCell control={form.control} name={`fields.${index}.required`} label="Required" locked={phone} />
                  <SwitchCell control={form.control} name={`fields.${index}.visible`} label="Shown" locked={phone} />
                  <div className="ml-auto flex h-10 items-center lg:ml-0">
                    {phone ? (
                      <span className="inline-grid size-8 place-items-center text-ink-soft" title="The phone field cannot be removed">
                        <Lock className="size-4" aria-label="The phone field cannot be removed" />
                      </span>
                    ) : (
                      <Button type="button" variant="ghost" size="icon-sm" className="text-ink-soft hover:text-destructive" aria-label={`Remove ${item.label || 'this field'}`} onClick={() => remove(index)}>
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        <p className="mt-2 text-meta text-ink-soft">Removing a field also removes what was saved in it for every contact.</p>
      </FormSection>
      <div className="flex justify-end">
        <Button type="submit" disabled={save.isPending} className="h-10 min-w-32 rounded-xl px-5 font-bold">
          {save.isPending && <Loader2 className="animate-spin" />}
          Save fields
        </Button>
      </div>
    </form>
  )
}

function SwitchCell({
  control,
  name,
  label,
  locked,
}: {
  control: ReturnType<typeof useForm<Values>>['control']
  name: `fields.${number}.required` | `fields.${number}.visible`
  label: string
  locked: boolean
}) {
  return (
    <label className="flex h-10 items-center gap-2 lg:justify-center">
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Switch checked={locked || field.value} disabled={locked} onCheckedChange={field.onChange} aria-label={label} />
        )}
      />
      <span className="text-body text-ink lg:sr-only">{label}</span>
    </label>
  )
}
