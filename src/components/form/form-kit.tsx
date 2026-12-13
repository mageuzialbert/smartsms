import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { Check, ChevronsUpDown, Loader2, X, type LucideIcon } from 'lucide-react'
import { Controller, type Control, type ControllerProps, type FieldPath, type FieldValues } from 'react-hook-form'
import { Link } from 'react-router'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

/*
 * Add/edit forms: glass sections, solid white fields, sand accents and a
 * save bar that stays at the bottom of the screen. Fields are bound to
 * react-hook-form; validation messages come from the form's zod schema or
 * from the server (see applyServerErrors).
 */

/** Solid white field look, for inputs, select triggers and combobox buttons. */
export const fieldControl =
  'h-10 rounded-lg border-input bg-card text-emphasis text-ink shadow-none hover:border-ink-soft focus-visible:border-brand-600 focus-visible:ring-[3px] focus-visible:ring-ring/30 data-[size=default]:h-10 aria-invalid:border-destructive/60 aria-invalid:ring-destructive/15'

const labelClass = 'gap-1 text-body font-semibold text-ink'
const NONE = '__none__'

export interface FieldOption {
  value: string
  label: string
  /** Second line in the list, e.g. a phone number or SKU. */
  hint?: string | null
}

// ── Layout ──────────────────────────────────────────────────────────────────

/**
 * A titled card of fields. When the card itself is wide (a full-width
 * settings page on a big screen), the title moves to a column at the left and
 * the fields take the rest, so inputs keep a readable width; in a narrow
 * column it stays stacked. `stacked` keeps it stacked, for a wide table.
 */
export function FormSection({
  title,
  description,
  icon: Icon,
  action,
  stacked = false,
  className,
  children,
}: {
  title: string
  description?: ReactNode
  icon?: LucideIcon
  /** Small control at the right of the title, e.g. "Add line". */
  action?: ReactNode
  stacked?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    // min-w-0 here and on the grid's fields: a long unbroken value is cut (truncate) instead of widening the form past a phone screen.
    <section className={cn('@container glass-panel min-w-0 rounded-xl p-5 md:p-6', className)}>
      <div className={cn('grid gap-5', !stacked && '@5xl:grid-cols-[15rem_minmax(0,1fr)] @5xl:gap-x-10')}>
        <header className={cn('flex items-start gap-3', !stacked && '@5xl:flex-col')}>
          {Icon && (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-100/80 text-brand-700">
              <Icon className="size-[18px]" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-title leading-tight font-extrabold text-ink">{title}</h2>
            {description && <p className="mt-1 text-body text-ink-muted">{description}</p>}
          </div>
          {action}
        </header>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  )
}

/** Responsive field grid: one column on phones, two on tablets, `columns` on desktop. */
export function FormGrid({ columns = 3, className, children }: { columns?: 2 | 3 | 4; className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'grid gap-x-4 gap-y-5 sm:grid-cols-2 [&>*]:min-w-0',
        columns === 3 && 'lg:grid-cols-3',
        columns === 4 && 'lg:grid-cols-4',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Form-level error: what the server said when it is not about one field. */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <Alert variant="destructive" className="rounded-xl border-destructive/30 bg-destructive-soft">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}

/** Save bar, pinned to the bottom of the screen while the form scrolls. */
export function FormActions({
  cancelTo,
  submitting,
  submitLabel,
  disabled = false,
  secondary,
  children,
}: {
  cancelTo: string
  submitting: boolean
  submitLabel: string
  /** Saving is not allowed (e.g. the subscription has expired); say why in the form. */
  disabled?: boolean
  /** Another action beside the submit button, e.g. "Save and print". */
  secondary?: ReactNode
  /** Shown at the left, e.g. a total or "Save and add another". */
  children?: ReactNode
}) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 -mb-4 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-canvas px-4 py-3 md:-mx-6 md:-mb-6 md:px-6">
      {children && <div className="mr-auto flex min-w-0 items-center gap-3">{children}</div>}
      <Button asChild variant="ghost" className="h-10 rounded-xl px-4 font-semibold text-ink-muted hover:text-ink">
        <Link to={cancelTo}>Cancel</Link>
      </Button>
      {secondary}
      <Button type="submit" disabled={submitting || disabled} className="h-10 min-w-32 rounded-xl px-5 font-bold">
        {submitting && <Loader2 className="animate-spin" />}
        {submitLabel}
      </Button>
    </div>
  )
}

export function RequiredMark() {
  return (
    <span className="text-destructive" aria-hidden>
      *
    </span>
  )
}

// ── Fields ──────────────────────────────────────────────────────────────────

interface BaseFieldProps<T extends FieldValues> {
  control: Control<T>
  name: FieldPath<T>
  label: string
  required?: boolean
  /** Help under the field; hidden while the field shows an error. */
  description?: ReactNode
  disabled?: boolean
  className?: string
  /** Checks run in the browser, for forms that do not post to the API (e.g. the payment hand-off). */
  rules?: ControllerProps<T>['rules']
}

function FieldShell({
  id,
  label,
  required,
  description,
  error,
  className,
  children,
}: {
  id: string
  label: string
  required?: boolean
  description?: ReactNode
  error?: { message?: string }
  className?: string
  children: ReactNode
}) {
  return (
    <Field data-invalid={!!error} className={cn('gap-1.5', className)}>
      <FieldLabel htmlFor={id} className={labelClass}>
        {label}
        {required && <RequiredMark />}
      </FieldLabel>
      {children}
      {description && !error && <FieldDescription className="text-meta text-ink-soft">{description}</FieldDescription>}
      <FieldError errors={[error]} className="text-meta font-medium" />
    </Field>
  )
}

type InputProps = Omit<ComponentProps<'input'>, 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'ref' | 'disabled' | 'className'>

/** Text input. Values stay strings; convert them when submitting. */
export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  description,
  disabled,
  className,
  inputClassName,
  rules,
  ...input
}: BaseFieldProps<T> & InputProps & { inputClassName?: string }) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => (
        <FieldShell id={id} label={label} required={required} description={description} error={fieldState.error} className={className}>
          <Input
            id={id}
            {...input}
            name={field.name}
            ref={field.ref}
            value={field.value ?? ''}
            onChange={field.onChange}
            onBlur={field.onBlur}
            disabled={disabled}
            aria-invalid={fieldState.invalid || undefined}
            aria-required={required || undefined}
            className={cn(fieldControl, inputClassName)}
          />
        </FieldShell>
      )}
    />
  )
}

/** Amount or quantity typed in the business number format (see useAmountParser). */
export function AmountField<T extends FieldValues>(props: BaseFieldProps<T> & InputProps & { inputClassName?: string }) {
  return <TextField {...props} inputMode="decimal" autoComplete="off" inputClassName={cn('tabular-nums', props.inputClassName)} />
}

export function DateField<T extends FieldValues>(props: BaseFieldProps<T> & { min?: string; max?: string }) {
  return <TextField {...props} type="date" inputClassName="tabular-nums" />
}

export function TextareaField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  description,
  disabled,
  className,
  rows = 3,
  placeholder,
  maxLength,
}: BaseFieldProps<T> & { rows?: number; placeholder?: string; maxLength?: number }) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FieldShell id={id} label={label} required={required} description={description} error={fieldState.error} className={className}>
          <Textarea
            id={id}
            {...field}
            value={field.value ?? ''}
            rows={rows}
            placeholder={placeholder}
            maxLength={maxLength}
            disabled={disabled}
            aria-invalid={fieldState.invalid || undefined}
            className={cn(fieldControl, 'h-auto min-h-20 py-2.5')}
          />
        </FieldShell>
      )}
    />
  )
}

/**
 * Select for short lists. With `noneLabel` the field can be emptied (value "");
 * otherwise "" shows the placeholder.
 */
export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  description,
  disabled,
  className,
  options,
  placeholder = 'Choose…',
  noneLabel,
  onValueChange,
}: BaseFieldProps<T> & { options: FieldOption[]; placeholder?: string; noneLabel?: string; onValueChange?: (value: string) => void }) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value = field.value === '' || field.value === null || field.value === undefined ? (noneLabel ? NONE : '') : String(field.value)
        return (
          <FieldShell id={id} label={label} required={required} description={description} error={fieldState.error} className={className}>
            <Select
              value={value}
              disabled={disabled}
              onValueChange={(next) => {
                const stored = next === NONE ? '' : next
                field.onChange(stored)
                onValueChange?.(stored)
              }}
            >
              <SelectTrigger
                id={id}
                ref={field.ref}
                onBlur={field.onBlur}
                aria-invalid={fieldState.invalid || undefined}
                className={cn(fieldControl, 'w-full')}
              >
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
              <SelectContent>
                {noneLabel && <SelectItem value={NONE}>{noneLabel}</SelectItem>}
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldShell>
        )
      }}
    />
  )
}

/** Select with a search box, for long lists (units, brands, customer groups). Value "" is empty. */
export function ComboboxField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  description,
  disabled,
  className,
  options,
  placeholder = 'Choose…',
  clearable = true,
  onValueChange,
  rules,
}: BaseFieldProps<T> & { options: FieldOption[]; placeholder?: string; clearable?: boolean; onValueChange?: (value: string) => void }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field, fieldState }) => {
        const current = String(field.value ?? '')
        const selected = options.find((option) => option.value === current)
        const choose = (next: string) => {
          field.onChange(next)
          onValueChange?.(next)
        }
        return (
          <FieldShell id={id} label={label} required={required} description={description} error={fieldState.error} className={className}>
            <div className="relative">
              <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id={id}
                    ref={field.ref}
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    aria-invalid={fieldState.invalid || undefined}
                    disabled={disabled}
                    onBlur={field.onBlur}
                    className={cn(fieldControl, 'w-full justify-between px-3 font-normal')}
                  >
                    <span className={cn('truncate', !selected && 'text-muted-foreground')}>{selected?.label ?? placeholder}</span>
                    <ChevronsUpDown className="ml-auto text-ink-soft" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="menu-surface w-(--radix-popover-trigger-width) min-w-64 rounded-xl p-0" align="start">
                  <Command>
                    <CommandInput placeholder={`Search ${label.toLowerCase()}`} />
                    <CommandList>
                      <CommandEmpty>No match.</CommandEmpty>
                      <CommandGroup>
                        {options.map((option) => (
                          <CommandItem
                            key={option.value}
                            // cmdk filters on `value`; the id keeps entries with the same name apart.
                            value={`${option.label} ${option.hint ?? ''} #${option.value}`}
                            onSelect={() => {
                              choose(option.value)
                              setOpen(false)
                            }}
                          >
                            <Check className={cn('size-4 shrink-0', option.value === current ? 'opacity-100' : 'opacity-0')} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{option.label}</span>
                              {option.hint && <span className="block truncate text-xs text-muted-foreground">{option.hint}</span>}
                            </span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              {clearable && selected && !disabled && (
                <button
                  type="button"
                  onClick={() => choose('')}
                  aria-label={`Clear ${label.toLowerCase()}`}
                  className="absolute top-1/2 right-8 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-ink-soft hover:bg-brand-50 hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </FieldShell>
        )
      }}
    />
  )
}

/** On/off setting with its explanation next to the switch. */
export function SwitchField<T extends FieldValues>({ control, name, label, description, disabled, className }: Omit<BaseFieldProps<T>, 'required'>) {
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className={cn('flex items-start gap-3 rounded-xl border border-line bg-card px-3.5 py-3', className)}>
          <Switch id={id} ref={field.ref} checked={!!field.value} onCheckedChange={field.onChange} disabled={disabled} className="mt-0.5" />
          <div className="grid gap-0.5">
            <label htmlFor={id} className="text-body font-semibold text-ink">
              {label}
            </label>
            {description && <p className="text-meta text-ink-muted">{description}</p>}
          </div>
        </div>
      )}
    />
  )
}
