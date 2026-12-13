import { useId, type ReactNode } from 'react'
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form'

import { RequiredMark } from '@/components/form/form-kit'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'

export interface CheckOption {
  value: string
  label: string
  hint?: ReactNode
}

/** Several choices ticked from a short list (contact groups, sender IDs). The value is an array of strings. */
export function CheckListField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  options,
  empty,
  columns = 2,
}: {
  control: Control<T>
  name: FieldPath<T>
  label: string
  required?: boolean
  options: CheckOption[]
  /** Shown when there is nothing to choose. */
  empty: ReactNode
  columns?: 1 | 2 | 3
}) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value: string[] = Array.isArray(field.value) ? field.value : []
        const toggle = (item: string, on: boolean) => field.onChange(on ? [...value, item] : value.filter((entry) => entry !== item))
        return (
          <fieldset className="grid gap-2" aria-invalid={fieldState.invalid || undefined}>
            <legend className="mb-1.5 flex gap-1 text-body font-semibold text-ink">
              {label}
              {required && <RequiredMark />}
            </legend>
            {options.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-3.5 py-3 text-meta text-ink-muted">{empty}</p>
            ) : (
              <div className={cn('grid gap-2', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3')}>
                {options.map((option, index) => {
                  const checked = value.includes(option.value)
                  return (
                    <label
                      key={option.value}
                      htmlFor={`${id}-${index}`}
                      className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-xl border bg-card px-3.5 py-3 transition-colors',
                        checked ? 'border-brand-600 bg-brand-50/60' : 'border-line hover:border-ink-soft',
                      )}
                    >
                      <Checkbox
                        id={`${id}-${index}`}
                        ref={index === 0 ? field.ref : undefined}
                        checked={checked}
                        onCheckedChange={(on) => toggle(option.value, on === true)}
                        className="mt-0.5"
                      />
                      <span className="grid min-w-0 gap-0.5">
                        <span className="truncate text-body font-semibold text-ink">{option.label}</span>
                        {option.hint && <span className="text-meta text-ink-muted">{option.hint}</span>}
                      </span>
                    </label>
                  )
                })}
              </div>
            )}
            {fieldState.error && <p className="text-meta font-medium text-destructive">{fieldState.error.message}</p>}
          </fieldset>
        )
      }}
    />
  )
}
