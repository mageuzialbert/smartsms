import { useId } from 'react'
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form'

import { FileInput } from '@/components/form/file-input'
import { RequiredMark } from '@/components/form/form-kit'
import { Label } from '@/components/ui/label'

/** A file input bound to a form value (File or null). */
export function FileField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  accept,
  description,
}: {
  control: Control<T>
  name: FieldPath<T>
  label: string
  required?: boolean
  accept?: string
  description?: string
}) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <div className="grid gap-1.5">
          <Label htmlFor={id} className="gap-1 text-body font-semibold text-ink">
            {label}
            {required && <RequiredMark />}
          </Label>
          <FileInput
            id={id}
            ref={field.ref}
            accept={accept}
            file={(field.value as unknown) instanceof File ? (field.value as File) : null}
            invalid={fieldState.invalid}
            onChange={field.onChange}
          />
          {fieldState.error ? (
            <p className="text-meta font-medium text-destructive">{fieldState.error.message}</p>
          ) : (
            description && <p className="text-meta text-ink-soft">{description}</p>
          )}
        </div>
      )}
    />
  )
}
