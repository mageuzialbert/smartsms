import { useId, useRef } from 'react'
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form'

import { fieldControl, RequiredMark } from '@/components/form/form-kit'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { countSms } from '@/lib/sms'
import { cn } from '@/lib/utils'

import { tagLabel } from './tags'

/**
 * A message box: clicking a tag puts {TAG} at the cursor, and the counter
 * under it shows characters left and how many SMS parts the text needs.
 */
export function MessageField<T extends FieldValues>({
  control,
  name,
  label = 'Message',
  required,
  tags = [],
  rows = 6,
  counter = true,
  disabled,
  placeholder,
}: {
  control: Control<T>
  name: FieldPath<T>
  label?: string
  required?: boolean
  tags?: string[]
  rows?: number
  /** SMS parts counter; off for channels without SMS parts. */
  counter?: boolean
  disabled?: boolean
  placeholder?: string
}) {
  const id = useId()
  const box = useRef<HTMLTextAreaElement | null>(null)
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const text = String(field.value ?? '')
        const count = countSms(text)
        const insert = (tag: string) => {
          const element = box.current
          const at = element ? element.selectionStart : text.length
          const end = element ? element.selectionEnd : text.length
          const token = `{${tag}}`
          field.onChange(text.slice(0, at) + token + text.slice(end))
          requestAnimationFrame(() => {
            element?.focus()
            element?.setSelectionRange(at + token.length, at + token.length)
          })
        }
        return (
          <div className="grid gap-1.5">
            <Label htmlFor={id} className="gap-1 text-body font-semibold text-ink">
              {label}
              {required && <RequiredMark />}
            </Label>
            {tags.length > 0 && !disabled && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Insert a tag">
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => insert(tag)}
                    className="rounded-full border border-line bg-card px-2.5 py-0.5 text-meta font-semibold text-ink-muted hover:border-brand-600 hover:text-brand-700"
                  >
                    {tagLabel(tag)}
                  </button>
                ))}
              </div>
            )}
            <Textarea
              id={id}
              ref={(element) => {
                box.current = element
                field.ref(element)
              }}
              name={field.name}
              value={text}
              onChange={field.onChange}
              onBlur={field.onBlur}
              rows={rows}
              disabled={disabled}
              placeholder={placeholder}
              aria-invalid={fieldState.invalid || undefined}
              className={cn(fieldControl, 'h-auto min-h-28 py-2.5')}
            />
            <div className="flex flex-wrap justify-between gap-2 text-meta">
              {fieldState.error ? <span className="font-medium text-destructive">{fieldState.error.message}</span> : <span />}
              {counter && (
                <span className="text-ink-soft tabular-nums">
                  {count.remaining} characters left · {count.parts} {count.parts === 1 ? 'SMS' : 'SMS parts'}
                  {count.encoding === 'unicode' ? ' · Unicode' : ''}
                </span>
              )}
            </div>
          </div>
        )
      }}
    />
  )
}
