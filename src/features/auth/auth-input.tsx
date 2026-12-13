import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

type AuthInputProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string
  /** Shown under the box in red. */
  error?: string
  /** A quiet line under the box (when there is no error). */
  hint?: ReactNode
  /** Next to the label, e.g. "Forgot password?". */
  aside?: ReactNode
}

/** A labelled box for the signed-out pages, with its error line. Works with react-hook-form's register(). */
export function AuthInput({ label, error, hint, aside, className, ...props }: AuthInputProps) {
  const id = useId()
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {aside}
      </div>
      <Input
        id={id}
        className={cn('h-10', className)}
        aria-invalid={!!error}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        {...props}
      />
      <Note id={`${id}-note`} error={error} hint={hint} />
    </div>
  )
}

/** A password box with a show/hide button. */
export function AuthPasswordInput({ label, error, hint, aside, className, ...props }: AuthInputProps) {
  const id = useId()
  const [shown, setShown] = useState(false)
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {aside}
      </div>
      <div className="relative">
        <Input
          id={id}
          type={shown ? 'text' : 'password'}
          className={cn('h-10 pr-11', className)}
          aria-invalid={!!error}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          className="absolute top-0.5 right-0.5 flex size-9 items-center justify-center rounded-md text-ink-soft hover:bg-raised hover:text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
      <Note id={`${id}-note`} error={error} hint={hint} />
    </div>
  )
}

function Note({ id, error, hint }: { id: string; error?: string; hint?: ReactNode }) {
  if (error) {
    return (
      <p id={id} className="text-meta font-medium text-destructive">
        {error}
      </p>
    )
  }
  return hint ? (
    <p id={id} className="text-meta text-ink-soft">
      {hint}
    </p>
  ) : null
}
