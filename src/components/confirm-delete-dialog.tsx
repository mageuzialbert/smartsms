import type { ReactNode, RefObject } from 'react'
import { Loader2 } from 'lucide-react'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'

/**
 * "Delete …?" with Keep and Delete; stays open while the delete runs.
 * Focus goes back to `trigger` when given, else to `returnFocusTo` (e.g. the ⋯ button
 * of a row menu, since the menu item that opened the dialog is gone by then).
 */
export function ConfirmDeleteDialog({
  open,
  onOpenChange,
  title,
  description,
  pending,
  onConfirm,
  trigger,
  returnFocusTo,
  confirmLabel = 'Delete',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  pending: boolean
  /** Called on "Delete"; call `close` once the server has answered. */
  onConfirm: (close: () => void) => void
  /** The button that opens the dialog (rendered as its trigger). */
  trigger?: ReactNode
  returnFocusTo?: RefObject<HTMLElement | null>
  /** The confirming button, e.g. "Release". */
  confirmLabel?: string
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (trigger || !returnFocusTo?.current) return
          event.preventDefault()
          returnFocusTo.current.focus()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(event) => {
              // Stay open while deleting.
              event.preventDefault()
              onConfirm(() => onOpenChange(false))
            }}
          >
            {pending && <Loader2 className="animate-spin" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
