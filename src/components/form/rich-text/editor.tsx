import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { TriangleAlert } from 'lucide-react'

import type { RichTextEditorProps } from '@/components/form/rich-text-field'
import { analyseHtml, compareHtml, richTextExtensions, serializeEditor } from '@/components/form/rich-text/html'
import { Toolbar } from '@/components/form/rich-text/toolbar'
import { cn } from '@/lib/utils'

import './rich-text.css'

/**
 * The TipTap editor behind RichTextField (loaded on first use).
 *
 * The value only changes when the user edits: loading a value (or undoing
 * back to it) gives back the exact saved string. HTML the editor cannot show
 * opens in source mode with a note, until the user chooses the editor.
 */
export default function RichTextEditorImpl({ value, onChange, onBlur, id, labelId, label, disabled, invalid, rows = 5, handle }: RichTextEditorProps) {
  const [initial] = useState(() => analyseHtml(value))
  const [mode, setMode] = useState<'editor' | 'source'>(initial.lossless ? 'editor' : 'source')
  const [lossy, setLossy] = useState(!initial.lossless)
  // `loaded` is the value now in the editor and `baseline` the editor's own HTML for it;
  // `emitted` is the last value this field reported (or received).
  const track = useRef({ loaded: value, baseline: initial.output, emitted: value })
  const callbacks = useRef({ onChange, onBlur })
  useEffect(() => {
    callbacks.current = { onChange, onBlur }
  })
  const sourceRef = useRef<HTMLTextAreaElement>(null)

  const emit = (next: string) => {
    if (next === track.current.emitted) return
    track.current.emitted = next
    callbacks.current.onChange(next)
  }

  const [extensions] = useState(richTextExtensions)
  // The note saying why the text is shown as HTML, read out with the field.
  const noteId = `${id}-note`
  const editor = useEditor({
    extensions,
    content: value,
    editable: !disabled,
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        id,
        role: 'textbox',
        'aria-multiline': 'true',
        ...(labelId ? { 'aria-labelledby': labelId } : { 'aria-label': label }),
        // Kept up to date: useEditor passes changed options to the editor on each render.
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
        ...(lossy ? { 'aria-describedby': noteId } : {}),
        class: 'rich-text-content',
      },
    },
    onUpdate: ({ editor: current }) => {
      const html = serializeEditor(current)
      // Back where it started (e.g. after undo): report the saved value itself.
      emit(html === track.current.baseline ? track.current.loaded : html)
    },
    onBlur: () => callbacks.current.onBlur?.(),
  })

  /** Puts a value into the editor without reporting a change or adding an undo step. */
  const load = (target: Editor, next: string) => {
    target.chain().setMeta('addToHistory', false).setContent(next, { emitUpdate: false }).run()
    const baseline = serializeEditor(target)
    track.current = { loaded: next, baseline, emitted: next }
    const lost = compareHtml(next, baseline) !== null
    setLossy(lost)
    return lost
  }

  // A new value from outside (form reset, another template): load it.
  useEffect(() => {
    if (!editor || value === track.current.emitted) return
    const lost = load(editor, value)
    setMode(lost ? 'source' : 'editor')
    // Runs only when the value changes from outside (load and emit read refs).
  }, [value, editor])

  useEffect(() => {
    editor?.setEditable(!disabled, false)
  }, [editor, disabled])

  const toggleSource = () => {
    if (mode === 'source') {
      if (editor) load(editor, value)
      setMode('editor')
      requestAnimationFrame(() => editor?.commands.focus())
    } else {
      setMode('source')
      requestAnimationFrame(() => sourceRef.current?.focus())
    }
  }

  useImperativeHandle(
    handle,
    () => ({
      focus: () => (mode === 'source' ? sourceRef.current?.focus() : editor?.commands.focus()),
      insertText: (text: string) => {
        if (mode === 'source' && sourceRef.current) {
          const area = sourceRef.current
          const start = area.selectionStart ?? value.length
          const end = area.selectionEnd ?? start
          emit(value.slice(0, start) + text + value.slice(end))
          requestAnimationFrame(() => {
            area.focus()
            area.setSelectionRange(start + text.length, start + text.length)
          })
        } else {
          editor?.chain().focus().insertContent({ type: 'text', text }).run()
        }
      },
    }),
    // emit reads refs, so these are all it needs.
    [mode, editor, value],
  )

  const minHeight = `${Math.max(rows, 3) * 1.6 + 1.5}rem`

  return (
    <div className="grid gap-1.5">
      {lossy && (
        <p id={noteId} className="flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-soft px-2.5 py-2 text-[12px] leading-snug text-ink">
          <TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0 text-warning" />
          {disabled ? (
            <span>Shown as HTML because it has formatting the editor can't show.</span>
          ) : mode === 'source' ? (
            <span>
              This text has formatting the editor can't show. Edit it as HTML, or{' '}
              <button
                type="button"
                onClick={toggleSource}
                className="font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-warning/50"
              >
                switch to the editor
              </button>{' '}
              and accept the simplified version.
            </span>
          ) : (
            <span>Some formatting isn't shown here. It is kept until you change this text; your first change saves the simplified version.</span>
          )}
        </p>
      )}
      <div
        className={cn(
          'overflow-hidden rounded-xl border border-input bg-surface shadow-xs transition-[box-shadow,border-color] focus-within:border-brand-600/50 focus-within:ring-4 focus-within:ring-brand-600/15 hover:border-brand-600/30',
          invalid && 'border-destructive/60 focus-within:ring-destructive/15',
          disabled && 'pointer-events-none opacity-60',
        )}
      >
        {/* A read-only field shows only the text, as a disabled textarea does. */}
        {editor && !disabled && <Toolbar editor={editor} label={label} controls={id} source={mode === 'source'} onToggleSource={toggleSource} />}
        {mode === 'source' ? (
          <textarea
            ref={sourceRef}
            id={id}
            value={value}
            onChange={(event) => emit(event.target.value)}
            onBlur={() => callbacks.current.onBlur?.()}
            disabled={disabled}
            spellCheck={false}
            aria-labelledby={labelId}
            aria-label={labelId ? undefined : `${label} (HTML)`}
            aria-invalid={invalid || undefined}
            aria-describedby={lossy ? noteId : undefined}
            className="block max-h-[min(32rem,60vh)] w-full resize-y bg-surface px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-ink outline-none"
            style={{ minHeight }}
          />
        ) : (
          <EditorContent editor={editor} className="rich-text-area" style={{ minHeight }} />
        )}
      </div>
    </div>
  )
}
