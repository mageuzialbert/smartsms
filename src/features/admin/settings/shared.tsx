import { useState, type ReactNode } from 'react'
import { Check, Copy, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Save button at the bottom right of a settings section. */
export function SaveRow({ pending, disabled, label = 'Save changes' }: { pending: boolean; disabled?: boolean; label?: string }) {
  return (
    <div className="mt-6 flex justify-end">
      <Button type="submit" disabled={pending || disabled} className="min-w-32">
        {pending && <Loader2 className="animate-spin" />}
        {label}
      </Button>
    </div>
  )
}

/** A read-only value with a copy button, e.g. the cron line. */
export function CopyBox({ value, className }: { value: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className={cn('flex items-start gap-2 rounded-lg border border-line bg-muted/50 p-3', className)}>
      <code className="min-w-0 flex-1 break-all font-mono text-meta text-ink">{value}</code>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-label="Copy"
        onClick={() =>
          navigator.clipboard.writeText(value).then(
            () => (setCopied(true), setTimeout(() => setCopied(false), 1500)),
            () => toast.error('Copy failed. Select the text and copy it yourself.'),
          )
        }
      >
        {copied ? <Check /> : <Copy />}
      </Button>
    </div>
  )
}

/** Renders saved HTML in a sandboxed frame (no scripts), e.g. an email or the terms page. */
export function HtmlPreview({ html, title, className }: { html: string; title: string; className?: string }) {
  return (
    <iframe
      title={title}
      sandbox=""
      srcDoc={`<!doctype html><html><head><meta charset="utf-8"><style>body{font:14px/1.6 system-ui,sans-serif;color:#1f2937;margin:16px;word-wrap:break-word}img{max-width:100%}</style></head><body>${html}</body></html>`}
      className={cn('h-96 w-full rounded-lg border border-line bg-white', className)}
    />
  )
}

/** A short note under a section, e.g. why something is read-only here. */
export function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-line bg-muted/40 px-3.5 py-2.5 text-meta text-ink-muted">{children}</p>
}
