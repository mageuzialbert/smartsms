import { lazy, Suspense, useId, useRef, type ReactNode, type Ref } from 'react'
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form'

import { RequiredMark } from '@/components/form/form-kit'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/*
 * Rich text (Blade: Quill) for the fields the server stores and shows as
 * HTML, such as the terms of use and the privacy policy. The editor code
 * (TipTap) loads on first use, so it is not part of the main bundle.
 *
 * Saved HTML is never changed just by opening a form: the field keeps its
 * value byte-for-byte until the user edits it, and text with formatting the
 * editor cannot show opens as HTML source (see rich-text/html.ts).
 */

/** Lets a page insert text (e.g. a {tag}) where the cursor is. */
export interface RichTextHandle {
  insertText: (text: string) => void
  focus: () => void
}

export interface RichTextEditorProps {
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  /** Id of the editable area (and of the HTML textarea in source mode). */
  id: string
  /** Id of the visible label, for screen readers. */
  labelId?: string
  label: string
  disabled?: boolean
  invalid?: boolean
  /** Visible height of the writing area, in lines. */
  rows?: number
  handle?: Ref<RichTextHandle>
}

const LazyRichTextEditor = lazy(() => import('@/components/form/rich-text/editor'))

/** Editor without react-hook-form (e.g. the communicator). */
export function RichTextEditor(props: RichTextEditorProps) {
  return (
    <Suspense fallback={<EditorSkeleton rows={props.rows ?? 5} />}>
      <LazyRichTextEditor {...props} />
    </Suspense>
  )
}

function EditorSkeleton({ rows }: { rows: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-input bg-surface shadow-xs" role="status" aria-busy="true">
      <span className="sr-only">Loading the editor</span>
      <div className="flex gap-1 border-b border-brand-900/[0.08] bg-brand-50/50 px-2 py-1.5">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="size-7 rounded-lg bg-brand-900/[0.06]" />
        ))}
      </div>
      <div className="grid gap-2 px-3.5 py-3" style={{ minHeight: `${Math.max(rows, 3) * 1.6 + 1.5}rem` }}>
        <Skeleton className="h-3.5 w-3/4 rounded bg-brand-900/[0.05]" />
        <Skeleton className="h-3.5 w-1/2 rounded bg-brand-900/[0.05]" />
      </div>
    </div>
  )
}

/** Rich text bound to react-hook-form, with the form kit's label, help and error. */
export function RichTextField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  description,
  disabled,
  className,
  rows = 5,
  handle,
}: {
  control: Control<T>
  name: FieldPath<T>
  label: string
  required?: boolean
  description?: ReactNode
  disabled?: boolean
  className?: string
  rows?: number
  handle?: Ref<RichTextHandle>
}) {
  const id = useId()
  const labelId = `${id}-label`
  const own = useRef<RichTextHandle>(null)
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={!!fieldState.error} className={cn('gap-1.5', className)}>
          <FieldLabel
            id={labelId}
            htmlFor={id}
            className="gap-1 text-[12.5px] font-semibold text-ink"
            // The editable area is not a form control, so the label focuses it by hand.
            onClick={() => own.current?.focus()}
          >
            {label}
            {required && <RequiredMark />}
          </FieldLabel>
          <RichTextEditor
            id={id}
            labelId={labelId}
            label={label}
            value={field.value ?? ''}
            onChange={field.onChange}
            onBlur={field.onBlur}
            disabled={disabled}
            invalid={fieldState.invalid}
            rows={rows}
            handle={(instance) => {
              own.current = instance
              if (typeof handle === 'function') handle(instance)
              else if (handle) handle.current = instance
            }}
          />
          {description && !fieldState.error && <FieldDescription className="text-[12px] text-ink-soft">{description}</FieldDescription>}
          <FieldError errors={[fieldState.error]} className="text-[12px] font-medium" />
        </Field>
      )}
    />
  )
}
