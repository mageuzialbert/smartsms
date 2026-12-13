import { useState, type ReactNode } from 'react'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { Button } from '@/components/ui/button'

/** A bulk-bar button that asks first (Delete, Release…); `onConfirm` gets `close`. */
export function ConfirmButton({
  children,
  title,
  description,
  pending,
  onConfirm,
  destructive = true,
  confirmLabel,
  size = 'sm',
}: {
  children: ReactNode
  title: string
  description: ReactNode
  pending: boolean
  onConfirm: (close: () => void) => void
  destructive?: boolean
  confirmLabel?: string
  /** "default" for a page header action. */
  size?: 'sm' | 'default'
}) {
  const [open, setOpen] = useState(false)
  return (
    <ConfirmDeleteDialog
      open={open}
      onOpenChange={setOpen}
      title={title}
      description={description}
      pending={pending}
      onConfirm={onConfirm}
      confirmLabel={confirmLabel}
      trigger={
        <Button size={size} variant="outline" className={destructive ? 'text-destructive hover:text-destructive' : undefined}>
          {children}
        </Button>
      }
    />
  )
}
