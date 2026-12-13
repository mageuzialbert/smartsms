import { useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'
import {
  Baseline,
  Bold,
  ChevronDown,
  CodeXml,
  Highlighter,
  Italic,
  Link,
  List,
  ListIndentDecrease,
  ListIndentIncrease,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignJustify,
  TextAlignStart,
  Underline,
  Undo2,
  type LucideIcon,
} from 'lucide-react'

import { linkHref, TABLE_DEFAULTS } from '@/components/form/rich-text/html'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+'

const BLOCKS = [
  { value: 'p', label: 'Paragraph' },
  { value: '1', label: 'Heading 1' },
  { value: '2', label: 'Heading 2' },
  { value: '3', label: 'Heading 3' },
  { value: '4', label: 'Heading 4' },
] as const

/** TinyMCE's default text colours, in its order. */
const COLOURS = [
  ['#000000', 'Black'],
  ['#4d4d4d', 'Dark grey'],
  ['#999999', 'Grey'],
  ['#e03e2d', 'Red'],
  ['#e67e23', 'Orange'],
  ['#f1c40f', 'Yellow'],
  ['#2dc26b', 'Green'],
  ['#3598db', 'Blue'],
  ['#b96ad9', 'Purple'],
  ['#843fa1', 'Dark purple'],
  ['#169179', 'Dark turquoise'],
  ['#ffffff', 'White'],
] as const

const buttonClass =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-lg sm:size-[30px] text-ink-muted transition-colors outline-none hover:bg-brand-900/[0.06] hover:text-ink focus-visible:ring-2 focus-visible:ring-brand-600/40 disabled:pointer-events-none disabled:opacity-40 aria-pressed:bg-brand-100 aria-pressed:text-brand-800 data-[state=open]:bg-brand-900/[0.06] [&_svg]:size-4'

/** Square icon button with a tooltip; keeps the editor's selection when clicked. */
function ToolButton({
  label,
  shortcut,
  icon: Icon,
  active,
  disabled,
  onClick,
  className,
  ...rest
}: {
  label: string
  shortcut?: string
  icon: LucideIcon
  active?: boolean
  disabled?: boolean
  onClick?: () => void
  className?: string
} & Record<`data-${string}`, string>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-toolbar-item=""
          tabIndex={-1}
          aria-label={label}
          aria-pressed={active === undefined ? undefined : active && !disabled}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClick}
          className={cn(buttonClass, className)}
          {...rest}
        >
          <Icon aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="flex items-center gap-1.5">
        {label}
        {shortcut && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  )
}

/** A tool that opens a popover or menu (the Radix trigger passes its props and ref through). */
function TriggerButton({
  label,
  icon: Icon,
  active,
  children,
  className,
  ...rest
}: { label: string; icon: LucideIcon; active?: boolean; children?: ReactNode } & ComponentProps<'button'>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-toolbar-item=""
          tabIndex={-1}
          aria-label={label}
          onMouseDown={(event) => event.preventDefault()}
          {...rest}
          className={cn(buttonClass, 'relative', active && !rest.disabled && 'bg-brand-100 text-brand-800', className)}
        >
          <Icon aria-hidden />
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * Tools that belong together; the toolbar wraps between groups, never inside one.
 * Each group starts with a divider, hidden when the group starts a row.
 */
function ToolGroup({ divider = true, className, children }: { divider?: boolean; className?: string; children: ReactNode }) {
  return (
    <div data-tool-group="" className={cn('flex items-center gap-0.5', className)}>
      {divider && <span data-divider="" aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-brand-900/[0.1]" />}
      {children}
    </div>
  )
}

/**
 * Marks the groups that start a row (`data-row-start`), so their divider hides.
 * `onLayout` runs too (and on scroll), e.g. to show that more tools are off to the side.
 */
function useRowStarts(ref: RefObject<HTMLDivElement | null>, onLayout: () => void) {
  useLayoutEffect(() => {
    const toolbar = ref.current
    if (!toolbar) return
    const mark = () => {
      onLayout()
      let rowBottom = -Infinity
      toolbar.querySelectorAll<HTMLElement>(':scope > [data-tool-group]').forEach((group) => {
        if (group.offsetParent === null) return
        const starts = group.offsetTop >= rowBottom - 1
        group.toggleAttribute('data-row-start', starts)
        rowBottom = starts ? group.offsetTop + group.offsetHeight : Math.max(rowBottom, group.offsetTop + group.offsetHeight)
      })
    }
    mark()
    const observer = new ResizeObserver(mark)
    observer.observe(toolbar)
    return () => observer.disconnect()
  })
}

/** Props for a menu's or popover's content, and a reset for when it opens. */
type MenuFocus = {
  onOpen: () => void
  content: { onInteractOutside: (event: Event) => void; onCloseAutoFocus: (event: Event) => void }
}

/**
 * Where focus goes when a menu or popover closes. Escape or choosing an item puts the cursor back in the
 * text, as TinyMCE does. A click or Tab to something outside the toolbar (another field, the text itself)
 * leaves focus there, so typing lands where the user went.
 */
function useMenuFocus(editor: Editor, toolbar: RefObject<HTMLDivElement | null>): MenuFocus {
  const wentElsewhere = useRef(false)
  return {
    onOpen: () => {
      wentElsewhere.current = false
    },
    content: {
      // Radix calls this for a pointer down or a focus move outside the open menu.
      onInteractOutside: (event) => {
        wentElsewhere.current = !toolbar.current?.contains(event.target as Node | null)
      },
      onCloseAutoFocus: (event) => {
        event.preventDefault()
        if (!wentElsewhere.current) editor.commands.focus()
        wentElsewhere.current = false
      },
    },
  }
}

export function Toolbar({
  editor,
  label,
  controls,
  source,
  onToggleSource,
}: {
  editor: Editor
  label: string
  controls: string
  source: boolean
  onToggleSource: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // Phones: the toolbar scrolls sideways; a fade on the right says more tools follow.
  const [more, setMore] = useState(false)
  const checkMore = () => {
    const toolbar = ref.current
    if (toolbar) setMore(toolbar.scrollWidth - toolbar.scrollLeft - toolbar.clientWidth > 1)
  }
  useRowStarts(ref, checkMore)
  const [current, setCurrent] = useState(0)
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      align: (['left', 'center', 'right', 'justify'] as const).find((value) => e.isActive({ textAlign: value })) ?? null,
      block: BLOCKS.find((block) => (block.value === 'p' ? e.isActive('paragraph') : e.isActive('heading', { level: Number(block.value) })))?.value ?? null,
      link: (e.getAttributes('link').href as string | undefined) ?? null,
      color: (e.getAttributes('textStyle').color as string | undefined) ?? null,
      background: (e.getAttributes('textStyle').backgroundColor as string | undefined) ?? null,
      inTable: e.isActive('table'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
      canIndent: e.can().sinkListItem('listItem'),
      canOutdent: e.can().liftListItem('listItem'),
    }),
  })
  const chain = () => editor.chain().focus()
  const menuFocus = useMenuFocus(editor, ref)

  // One tab stop for the whole toolbar; arrow keys move between its tools.
  const items = () => [...(ref.current?.querySelectorAll<HTMLElement>('[data-toolbar-item]:not(:disabled)') ?? [])]
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = items()
    const at = list.indexOf(document.activeElement as HTMLElement)
    if (at === -1) return
    let next = at
    if (event.key === 'ArrowRight') next = (at + 1) % list.length
    else if (event.key === 'ArrowLeft') next = (at - 1 + list.length) % list.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = list.length - 1
    else return
    event.preventDefault()
    list[next].focus()
  }
  const tabStop = () => {
    const list = items()
    list.forEach((item, index) => item.setAttribute('tabindex', index === Math.min(current, list.length - 1) ? '0' : '-1'))
  }

  return (
    <div className="relative">
      <div
        ref={(node) => {
          ref.current = node
          if (node) tabStop()
        }}
        onScroll={checkMore}
        role="toolbar"
        aria-label={`${label}: formatting`}
        aria-controls={controls}
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          const index = items().indexOf(event.target as HTMLElement)
          if (index !== -1 && index !== current) setCurrent(index)
        }}
        // Phones: one row that scrolls sideways (as TinyMCE does on phones), with finger-sized tools.
        className="flex flex-wrap items-center gap-x-0.5 gap-y-1 border-b border-brand-900/[0.08] bg-brand-50/50 py-1 pr-1.5 pl-0.5 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:[scrollbar-width:thin]"
      >
        {/* In HTML mode only the switch back is offered. */}
        {!source && (
          <>
            <ToolGroup>
              <ToolButton label="Undo" shortcut={`${MOD}Z`} icon={Undo2} disabled={!state.canUndo} onClick={() => chain().undo().run()} />
              <ToolButton label="Redo" shortcut={`${MOD}Y`} icon={Redo2} disabled={!state.canRedo} onClick={() => chain().redo().run()} />
            </ToolGroup>
            <ToolGroup>
              <BlockMenu
                value={state.block}
                focus={menuFocus}
                onChange={(value) => (value === 'p' ? chain().setParagraph().run() : chain().setHeading({ level: Number(value) as 1 | 2 | 3 | 4 }).run())}
              />
            </ToolGroup>
            <ToolGroup>
              <ToolButton label="Bold" shortcut={`${MOD}B`} icon={Bold} active={state.bold} onClick={() => chain().toggleBold().run()} />
              <ToolButton label="Italic" shortcut={`${MOD}I`} icon={Italic} active={state.italic} onClick={() => chain().toggleItalic().run()} />
              <ToolButton label="Underline" shortcut={`${MOD}U`} icon={Underline} active={state.underline} onClick={() => chain().toggleUnderline().run()} />
              <ToolButton label="Strikethrough" icon={Strikethrough} active={state.strike} onClick={() => chain().toggleStrike().run()} />
              <ColourMenu
                label="Text colour"
                icon={Baseline}
                value={state.color}
                onPick={(colour) => editor.chain().setColor(colour).run()}
                onClear={() => editor.chain().unsetColor().run()}
                focus={menuFocus}
              />
              <ColourMenu
                label="Highlight colour"
                icon={Highlighter}
                value={state.background}
                onPick={(colour) => editor.chain().setBackgroundColor(colour).run()}
                onClear={() => editor.chain().unsetBackgroundColor().run()}
                focus={menuFocus}
              />
            </ToolGroup>
            <ToolGroup>
              <ToolButton label="Align left" icon={TextAlignStart} active={state.align === 'left'} onClick={() => chain().toggleTextAlign('left').run()} />
              <ToolButton label="Align centre" icon={TextAlignCenter} active={state.align === 'center'} onClick={() => chain().toggleTextAlign('center').run()} />
              <ToolButton label="Align right" icon={TextAlignEnd} active={state.align === 'right'} onClick={() => chain().toggleTextAlign('right').run()} />
              <ToolButton label="Justify" icon={TextAlignJustify} active={state.align === 'justify'} onClick={() => chain().toggleTextAlign('justify').run()} />
            </ToolGroup>
            <ToolGroup>
              <ToolButton label="Bulleted list" icon={List} active={state.bullet} onClick={() => chain().toggleBulletList().run()} />
              <ToolButton label="Numbered list" icon={ListOrdered} active={state.ordered} onClick={() => chain().toggleOrderedList().run()} />
              <ToolButton label="Decrease indent" shortcut="Shift+Tab" icon={ListIndentDecrease} disabled={!state.canOutdent} onClick={() => chain().liftListItem('listItem').run()} />
              <ToolButton label="Increase indent" shortcut="Tab" icon={ListIndentIncrease} disabled={!state.canIndent} onClick={() => chain().sinkListItem('listItem').run()} />
            </ToolGroup>
            <ToolGroup>
              <LinkMenu editor={editor} href={state.link} focus={menuFocus} />
              <TableMenu editor={editor} inTable={state.inTable} focus={menuFocus} />
              <ToolButton label="Clear formatting" icon={RemoveFormatting} onClick={() => chain().unsetAllMarks().clearNodes().run()} />
            </ToolGroup>
          </>
        )}
        <ToolGroup divider={false} className="ml-auto">
          <ToolButton label="Edit as HTML" icon={CodeXml} active={source} onClick={onToggleSource} />
        </ToolGroup>
      </div>
      {more && <span aria-hidden className="rich-text-more pointer-events-none absolute top-0 right-0 bottom-px w-10 sm:hidden" />}
    </div>
  )
}

function BlockMenu({
  value,
  onChange,
  focus,
}: {
  value: string | null
  onChange: (value: string) => void
  focus: MenuFocus
}) {
  const current = BLOCKS.find((block) => block.value === value)
  return (
    <DropdownMenu modal={false} onOpenChange={(open) => open && focus.onOpen()}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              data-toolbar-item=""
              tabIndex={-1}
              aria-label={`Text style: ${current?.label ?? 'Mixed'}`}
              onMouseDown={(event) => event.preventDefault()}
              className={cn(buttonClass, 'w-auto gap-1 px-2 text-[12.5px] font-semibold sm:w-auto')}
            >
              <span className="w-[4.3rem] truncate text-left">{current?.label ?? 'Mixed'}</span>
              <ChevronDown aria-hidden className="!size-3.5" />
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">Text style</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" {...focus.content}>
        {BLOCKS.map((block) => (
          <DropdownMenuItem
            key={block.value}
            onSelect={() => onChange(block.value)}
            className={cn(
              block.value === value && 'bg-brand-50 font-semibold',
              block.value === '1' && 'text-lg font-bold',
              block.value === '2' && 'text-base font-bold',
              block.value === '3' && 'font-bold',
              block.value === '4' && 'font-semibold',
            )}
          >
            {block.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The colour input needs #rrggbb; saved colours may be rgb(…). */
function hexColour(value: string | null): string {
  if (value && /^#[0-9a-f]{6}$/i.test(value)) return value
  const rgb = value?.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  return rgb ? `#${rgb.slice(1, 4).map((part) => Math.min(255, Number(part)).toString(16).padStart(2, '0')).join('')}` : '#000000'
}

function ColourMenu({
  label,
  icon,
  value,
  onPick,
  onClear,
  focus,
}: {
  label: string
  icon: LucideIcon
  value: string | null
  /** Applies the colour without moving focus: the popover stays open until it is done. */
  onPick: (colour: string) => void
  onClear: () => void
  focus: MenuFocus
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) focus.onOpen()
      }}
    >
      <PopoverTrigger asChild>
        <TriggerButton label={label} icon={icon}>
          {value && <span aria-hidden className="pointer-events-none absolute right-2 bottom-1 left-2 h-[3px] rounded-full" style={{ background: value }} />}
        </TriggerButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto rounded-xl p-3" {...focus.content}>
        <p className="mb-2 text-[12px] font-semibold text-ink">{label}</p>
        <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={label}>
          {COLOURS.map(([hex, name]) => (
            <button
              key={hex}
              type="button"
              aria-label={name}
              title={name}
              onClick={() => {
                onPick(hex)
                setOpen(false)
              }}
              className="size-7 rounded-md border border-brand-900/15 outline-none focus-visible:ring-2 focus-visible:ring-brand-600/50 focus-visible:ring-offset-1"
              style={{ background: hex }}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-[12px] text-ink-muted">
            <input
              type="color"
              aria-label={`Other ${label.toLowerCase()}`}
              defaultValue={hexColour(value)}
              className="size-7 cursor-pointer rounded-md border border-brand-900/15 bg-surface p-0.5"
              // Only the final choice (the native change event, when the picker closes), not every
              // shade passed while dragging (React's onChange fires on each input event).
              ref={(input) => {
                if (!input) return
                const done = () => {
                  onPick(input.value)
                  setOpen(false)
                }
                input.addEventListener('change', done)
                return () => input.removeEventListener('change', done)
              }}
            />
            Other
          </label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onClear()
              setOpen(false)
            }}
          >
            Remove colour
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function LinkMenu({ editor, href, focus }: { editor: Editor; href: string | null; focus: MenuFocus }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const apply = () => {
    const url = linkHref(text)
    if (!url) {
      setError('Enter a web address (https://…), an email address or a phone number (tel:…).')
      return
    }
    const chain = editor.chain().focus().extendMarkRange('link')
    if (editor.state.selection.empty && !href) chain.insertContent({ type: 'text', text: url.replace(/^(mailto:|tel:)/, ''), marks: [{ type: 'link', attrs: { href: url } }] }).run()
    else chain.setLink({ href: url }).run()
    setOpen(false)
  }
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setText(href ?? '')
          setError(null)
          focus.onOpen()
        }
      }}
    >
      <PopoverTrigger asChild>
        <TriggerButton label={href ? 'Edit link' : 'Add link'} icon={Link} active={!!href} />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] rounded-xl p-3" {...focus.content}>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            apply()
          }}
          className="grid gap-2"
        >
          <label htmlFor="rich-text-link" className="text-[12px] font-semibold text-ink">
            Link address
          </label>
          <Input
            id="rich-text-link"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setError(null)
            }}
            placeholder="https://example.com"
            inputMode="url"
            autoComplete="off"
            aria-invalid={!!error || undefined}
            className="h-9 rounded-lg text-[13px]"
          />
          {error && <p className="text-[12px] font-medium text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            {href && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  editor.chain().focus().extendMarkRange('link').unsetLink().run()
                  setOpen(false)
                }}
              >
                Remove link
              </Button>
            )}
            <Button type="submit" size="sm">
              {href ? 'Update link' : 'Add link'}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}

function TableMenu({ editor, inTable, focus }: { editor: Editor; inTable: boolean; focus: MenuFocus }) {
  const chain = () => editor.chain().focus()
  const items: [string, () => void][] = [
    ['Add row above', () => chain().addRowBefore().run()],
    ['Add row below', () => chain().addRowAfter().run()],
    ['Add column left', () => chain().addColumnBefore().run()],
    ['Add column right', () => chain().addColumnAfter().run()],
  ]
  const removals: [string, () => void][] = [
    ['Delete row', () => chain().deleteRow().run()],
    ['Delete column', () => chain().deleteColumn().run()],
    ['Delete table', () => chain().deleteTable().run()],
  ]
  return (
    <DropdownMenu modal={false} onOpenChange={(open) => open && focus.onOpen()}>
      <DropdownMenuTrigger asChild>
        <TriggerButton label="Table" icon={Table} active={inTable} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" {...focus.content}>
        <DropdownMenuItem
          disabled={inTable}
          onSelect={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).updateAttributes('table', TABLE_DEFAULTS).run()}
        >
          Insert table
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {items.map(([text, run]) => (
          <DropdownMenuItem key={text} disabled={!inTable} onSelect={run}>
            {text}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {removals.map(([text, run]) => (
          <DropdownMenuItem key={text} disabled={!inTable} variant="destructive" onSelect={run}>
            {text}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
