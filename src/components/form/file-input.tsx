import { forwardRef, useImperativeHandle, useRef } from 'react'
import { Paperclip, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** "report.csv · 12 KB" */
function describe(file: File): string {
  const kb = file.size / 1024
  const size = kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${(kb / 1024).toFixed(1)} MB`
  return `${file.name} · ${size}`
}

/**
 * A file picker that matches the other fields: a "Choose file" button, the
 * chosen file's name and size, and a button to clear it. Replaces the
 * browser's own "Choose File / No file chosen" control.
 */
export const FileInput = forwardRef<
  HTMLInputElement,
  {
    id?: string
    accept?: string
    file: File | null
    onChange: (file: File | null) => void
    invalid?: boolean
    disabled?: boolean
    /** Text on the button; "Choose file" by default. */
    label?: string
    placeholder?: string
    className?: string
  }
>(function FileInput({ id, accept, file, onChange, invalid, disabled, label = 'Choose file', placeholder = 'No file chosen', className }, ref) {
  const input = useRef<HTMLInputElement>(null)
  useImperativeHandle(ref, () => input.current as HTMLInputElement)

  return (
    <div
      className={cn(
        'flex h-10 min-w-0 items-center gap-2 rounded-md border border-input bg-card pr-1 pl-1 shadow-xs transition-colors',
        invalid && 'border-destructive',
        className,
      )}
    >
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        aria-invalid={invalid || undefined}
        onChange={(event) => {
          onChange(event.target.files?.[0] ?? null)
          event.target.value = ''
        }}
      />
      <Button type="button" variant="secondary" size="sm" className="h-8 shrink-0" disabled={disabled} onClick={() => input.current?.click()}>
        <Paperclip />
        {file ? 'Change' : label}
      </Button>
      <span className={cn('min-w-0 flex-1 truncate text-body', file ? 'text-ink' : 'text-ink-soft')} title={file?.name}>
        {file ? describe(file) : placeholder}
      </span>
      {file && !disabled && (
        <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Remove the file" onClick={() => onChange(null)}>
          <X />
        </Button>
      )}
    </div>
  )
})
