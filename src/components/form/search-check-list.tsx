import { useId, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form'

import { RequiredMark, type FieldOption } from '@/components/form/form-kit'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { cn } from '@/lib/utils'

/**
 * Several choices ticked from a long list with a search box (countries,
 * customers). The value is an array of option values.
 */
export function SearchCheckListField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  description,
  options,
  placeholder = 'Search',
  noun = 'items',
}: {
  control: Control<T>
  name: FieldPath<T>
  label: string
  required?: boolean
  description?: ReactNode
  options: FieldOption[]
  placeholder?: string
  /** Plural word for "Select all 192 countries". */
  noun?: string
}) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value: string[] = field.value ?? []
        const toggle = (option: string) => field.onChange(value.includes(option) ? value.filter((item) => item !== option) : [...value, option])
        const all = options.length > 0 && options.every((option) => value.includes(option.value))
        return (
          <div className="grid gap-1.5" role="group" aria-labelledby={id}>
            <div className="flex items-center justify-between gap-3">
              <span id={id} className="flex items-center gap-1 text-body font-semibold text-ink">
                {label}
                {required && <RequiredMark />}
                <span className="font-normal text-ink-muted">({value.length} chosen)</span>
              </span>
              <Button type="button" size="sm" variant="ghost" onClick={() => field.onChange(all ? [] : options.map((option) => option.value))}>
                {all ? 'Clear' : `All ${options.length} ${noun}`}
              </Button>
            </div>
            <Command className={cn('rounded-lg border border-input bg-card', fieldState.error && 'border-destructive/60')}>
              <CommandInput placeholder={placeholder} />
              <CommandList className="max-h-56">
                <CommandEmpty>Nothing found.</CommandEmpty>
                {options.map((option) => {
                  const on = value.includes(option.value)
                  return (
                    <CommandItem key={option.value} value={`${option.label} ${option.hint ?? ''} ${option.value}`} onSelect={() => toggle(option.value)} aria-selected={on}>
                      <span
                        aria-hidden
                        className={cn('flex size-4 shrink-0 items-center justify-center rounded border border-input', on && 'border-primary bg-primary text-primary-foreground')}
                      >
                        {on && <Check className="size-3" />}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{option.label}</span>
                      {option.hint && <span className="truncate text-meta text-ink-soft">{option.hint}</span>}
                    </CommandItem>
                  )
                })}
              </CommandList>
            </Command>
            {description && !fieldState.error && <p className="text-meta text-ink-soft">{description}</p>}
            {fieldState.error && <p className="text-meta font-medium text-destructive">{fieldState.error.message}</p>}
          </div>
        )
      }}
    />
  )
}
