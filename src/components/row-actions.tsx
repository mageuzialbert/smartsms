import { useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { MoreHorizontal, Trash2, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'
import { cn, hasContent } from '@/lib/utils'

const MENU_SURFACE = 'w-[212px] rounded-lg border-line bg-popover p-1 shadow-pop'

/** A Delete that asks first. Its dialog lives beside the menu, so it stays open after the menu closes. */
export type RowDeleteAction = {
  /** Menu text, default "Delete". */
  label?: string
  title: string
  description: ReactNode
  pending: boolean
  /** Called on "Delete"; call `close` once the server has answered. */
  onConfirm: (close: () => void) => void
  /** The dialog's confirming button, default "Delete". */
  confirmLabel?: string
  /** Set when the row can't be deleted: the item is greyed out and says why. */
  disabledReason?: string
}

/**
 * The ⋯ menu at the end of a table row, or in a record panel's header
 * (`variant="header"`: an outlined button beside the primary action). Callers
 * keep their own permission checks: an item that is not allowed is simply not
 * rendered. `deleteAction` adds Delete last, in red, with its confirmation.
 */
export function RowActions({
  label,
  header,
  busy,
  children,
  deleteAction,
  variant = 'row',
}: {
  label: string
  header?: ReactNode
  busy?: boolean
  children?: ReactNode
  deleteAction?: RowDeleteAction
  variant?: 'row' | 'header'
}) {
  const [confirming, setConfirming] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <RowActionsMenu label={label} header={header} busy={busy} triggerRef={triggerRef} variant={variant}>
        {children}
        {deleteAction && (
          <>
            {hasContent(children) && <RowActionsSeparator />}
            <RowActionsItem icon={Trash2} destructive disabled={!!deleteAction.disabledReason} onSelect={() => setConfirming(true)}>
              {deleteAction.label ?? 'Delete'}
              {deleteAction.disabledReason ? ` (${deleteAction.disabledReason.toLowerCase()})` : ''}
            </RowActionsItem>
          </>
        )}
      </RowActionsMenu>
      {deleteAction && (
        <ConfirmDeleteDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={deleteAction.title}
          description={deleteAction.description}
          pending={deleteAction.pending}
          onConfirm={deleteAction.onConfirm}
          returnFocusTo={triggerRef}
          confirmLabel={deleteAction.confirmLabel}
        />
      )}
    </>
  )
}

function RowActionsMenu({
  label,
  header,
  busy,
  triggerRef,
  variant,
  children,
}: {
  label: string
  header?: ReactNode
  busy?: boolean
  triggerRef: RefObject<HTMLButtonElement | null>
  variant: 'row' | 'header'
  children: ReactNode
}) {
  const headerId = useId()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variant === 'header' ? (
          <Button ref={triggerRef} size="icon-sm" variant="outline" className="text-ink-muted" aria-label={label} disabled={busy}>
            {busy ? <Spinner /> : <MoreHorizontal />}
          </Button>
        ) : (
          <button
            ref={triggerRef}
            type="button"
            data-slot="row-actions-trigger"
            aria-label={label}
            disabled={busy}
            className="inline-grid size-8 place-items-center rounded-md text-ink-soft opacity-55 transition-[opacity,background-color,color] outline-none hover:bg-raised-strong hover:text-ink hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-default pointer-coarse:size-10 pointer-coarse:opacity-100 data-[state=open]:bg-raised-strong data-[state=open]:text-ink data-[state=open]:opacity-100 [tr:hover_&]:opacity-100"
          >
            {busy ? <Spinner className="size-4" /> : <MoreHorizontal className="size-[17px]" />}
          </button>
        )}
      </DropdownMenuTrigger>
      {/* The header (e.g. "added by") describes the menu, so screen readers announce it too. */}
      <DropdownMenuContent align="end" className={MENU_SURFACE} aria-describedby={header ? headerId : undefined}>
        {header && <div id={headerId} className="mb-0.5 border-b border-line-soft px-2 pt-1.5 pb-2 text-caption leading-snug text-ink-muted [&_b]:font-semibold [&_b]:text-ink">{header}</div>}
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** A labelled group of items; renders nothing when none of its items are allowed. */
export function RowActionsGroup({ label, children }: { label: string; children: ReactNode }) {
  if (!hasContent(children)) return null
  return (
    <div role="group" aria-label={label}>
      <div className="px-2 pt-2 pb-1 text-caption font-bold tracking-[.08em] text-ink-soft uppercase">{label}</div>
      {children}
    </div>
  )
}

const ITEM =
  'gap-2 rounded-[7px] px-2 py-1.5 text-body text-ink focus:bg-brand-100 focus:text-ink [&_svg]:size-3.5! [&_svg]:text-ink-soft focus:[&_svg]:text-brand-700'
const DESTRUCTIVE = 'text-destructive focus:bg-destructive-soft focus:text-destructive [&_svg]:text-destructive! focus:[&_svg]:text-destructive!'

/** One action: `onSelect` for a handler, `to` for an app route, `href` for a file or the classic system. */
export function RowActionsItem({
  icon: Icon,
  children,
  onSelect,
  to,
  href,
  target,
  download,
  disabled,
  destructive,
  className,
}: {
  icon: LucideIcon
  children: ReactNode
  onSelect?: () => void
  to?: string
  href?: string
  target?: string
  download?: string
  disabled?: boolean
  destructive?: boolean
  className?: string
}) {
  const classes = cn(ITEM, destructive && DESTRUCTIVE, className)
  const content = (
    <>
      <Icon aria-hidden />
      {children}
    </>
  )
  if (to) {
    return (
      <DropdownMenuItem asChild disabled={disabled} className={classes}>
        <Link to={to}>{content}</Link>
      </DropdownMenuItem>
    )
  }
  if (href) {
    return (
      <DropdownMenuItem asChild disabled={disabled} className={classes}>
        <a href={href} target={target} rel={target === '_blank' ? 'noreferrer' : undefined} download={download}>
          {content}
        </a>
      </DropdownMenuItem>
    )
  }
  return (
    <DropdownMenuItem disabled={disabled} className={classes} onSelect={onSelect}>
      {content}
    </DropdownMenuItem>
  )
}

/** The less used actions, in a "More" submenu; renders nothing when none are allowed. */
export function RowActionsMore({ children, label = 'More' }: { children: ReactNode; label?: string }) {
  if (!hasContent(children)) return null
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className={cn(ITEM, 'data-[state=open]:bg-brand-100 data-[state=open]:text-ink')}>
        <MoreHorizontal aria-hidden />
        {label}
      </DropdownMenuSubTrigger>
      <DropdownMenuPortal>
        <DropdownMenuSubContent className={MENU_SURFACE} sideOffset={6}>
          {children}
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>
  )
}

export function RowActionsSeparator() {
  return <DropdownMenuSeparator className="mx-0.5 my-1 bg-line-soft" />
}
