import { Editor, type AnyExtension } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Image } from '@tiptap/extension-image'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import { TextAlign } from '@tiptap/extension-text-align'
import { BackgroundColor, Color, FontFamily, FontSize, LineHeight, TextStyle } from '@tiptap/extension-text-style'

/*
 * The rich text editor's HTML handling, kept apart from React so the same
 * code can be checked against saved data in a plain browser page.
 *
 * Saved text may come from the Blade app's Quill editor or from HTML typed by
 * hand. The editor below understands paragraphs, headings, lists, alignment,
 * bold/italic/underline/strike, colours, links, images and tables. Anything
 * else (Quill's ql-* classes, for one) would be dropped by TipTap, so
 * `analyseHtml` tells the field to open in HTML source mode instead, and the
 * saved value is never changed until the user edits it.
 */

/** A `style` attribute kept as written (tables and cells, as TinyMCE writes them). */
const styleAttribute = (strip?: RegExp) => ({
  default: null,
  parseHTML: (element: HTMLElement) => {
    const style = element.getAttribute('style')
    if (!style) return null
    const kept = strip
      ? style
          .split(';')
          .filter((part) => part.trim() !== '' && !strip.test(part))
          .join(';')
          .trim()
      : style.trim()
    return kept === '' ? null : kept
  },
  renderHTML: (attributes: Record<string, unknown>) => (attributes.style ? { style: attributes.style as string } : {}),
})

/** Cells keep their own style (width, borders); text-align is the cell's `align` attribute. */
const cellAttributes = {
  style: styleAttribute(/^\s*text-align\s*:/i),
}

/**
 * Web, email and phone links, plus links without a scheme:
 * a {tag}, a #place on the page and a /path.
 * Any other scheme (javascript:, data:…) is refused. "example.com" becomes https://example.com.
 */
export function linkHref(input: string): string | null {
  const value = input.trim()
  if (value === '') return null
  if (/^(https?:\/\/|mailto:|tel:)\S+$/i.test(value)) return value
  if (/^(\{[a-z0-9_]+\}|#|\.{0,2}\/)\S*$/i.test(value)) return value
  if (/^[^\s:/@]+@[^\s:/@]+\.[^\s:/@]+$/.test(value)) return `mailto:${value}`
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(value)) return `https://${value}`
  return null
}

export const TABLE_DEFAULTS = { border: '1', style: 'border-collapse: collapse; width: 100%;' }

export function richTextExtensions(): AnyExtension[] {
  return [
    StarterKit.configure({
      // An extra empty paragraph after a list or table would change the saved text on load.
      trailingNode: false,
      link: {
        openOnClick: false,
        autolink: false,
        // Keep what the saved link has; add nothing (TipTap adds target/rel by default).
        HTMLAttributes: { target: null, rel: null, class: null },
      },
    }),
    TextStyle,
    Color,
    BackgroundColor,
    FontFamily,
    FontSize,
    LineHeight,
    TextAlign.configure({ types: ['heading', 'paragraph', 'listItem'] }),
    Image.configure({ inline: true, allowBase64: true }),
    Table.extend({
      addAttributes() {
        return {
          ...this.parent?.(),
          border: { default: null },
          style: styleAttribute(),
        }
      },
    }).configure({ resizable: false }),
    TableRow,
    TableHeader.extend({
      addAttributes() {
        return { ...this.parent?.(), ...cellAttributes }
      },
    }),
    TableCell.extend({
      addAttributes() {
        return { ...this.parent?.(), ...cellAttributes }
      },
    }),
  ]
}

/**
 * The editor's HTML in the shape TinyMCE saves: list items and table cells
 * without a wrapping paragraph, empty paragraphs kept visible with &nbsp;,
 * no editing-only table styles. Empty editor → ''.
 */
export function serializeEditor(editor: Editor): string {
  if (editor.isEmpty) return ''
  const root = document.createElement('template')
  root.innerHTML = editor.getHTML()
  const content = root.content

  content.querySelectorAll('span').forEach((span) => {
    if (span.attributes.length === 0) span.replaceWith(...span.childNodes)
  })
  content.querySelectorAll('table').forEach((table) => {
    if (/^\s*min-width:\s*[\d.]+px;?\s*$/i.test(table.getAttribute('style') ?? '')) table.removeAttribute('style')
    table.querySelectorAll(':scope > colgroup').forEach((group) => {
      const sized = [...group.querySelectorAll('col')].some((col) => /(^|;)\s*width:/i.test(col.getAttribute('style') ?? ''))
      if (!sized) group.remove()
    })
  })
  content.querySelectorAll('li').forEach((item) => {
    const first = item.firstElementChild
    const blocks = [...item.children].filter((child) => !['UL', 'OL'].includes(child.tagName))
    if (first?.tagName === 'P' && first.attributes.length === 0 && blocks.length === 1) first.replaceWith(...first.childNodes)
  })
  content.querySelectorAll('td, th').forEach((cell) => {
    const only = cell.firstElementChild
    if (cell.childNodes.length === 1 && only?.tagName === 'P' && only.attributes.length === 0) only.replaceWith(...only.childNodes)
  })
  content.querySelectorAll('p').forEach((paragraph) => {
    if (paragraph.childNodes.length === 0) paragraph.textContent = ' '
  })
  return root.innerHTML
}

/* ------------------------------------------------------------------ */
/* What the HTML shows: the canonical form used to spot lost markup.   */
/* ------------------------------------------------------------------ */

const BLOCKS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'TABLE', 'TR', 'TD', 'TH', 'HR'])
/** Elements whose inline content sits in an (implicit) paragraph. */
const FLOW_CONTAINERS = new Set(['BODY', 'LI', 'TD', 'TH', 'BLOCKQUOTE'])
/**
 * Wrappers that add nothing (TipTap writes tbody itself). A thead or tfoot is
 * not one: TipTap would move their rows into the body (a footer row to the
 * top, a header that no longer repeats on each printed page).
 */
const TRANSPARENT = new Set(['TBODY'])
const INLINE_MARKS: Record<string, string> = {
  STRONG: 'bold',
  B: 'bold',
  EM: 'italic',
  I: 'italic',
  U: 'underline',
  S: 'strike',
  STRIKE: 'strike',
  DEL: 'strike',
  CODE: 'code',
}
const COLLAPSE = /[ \t\r\n\f]+/g

type Token = { kind: 'text'; marks: string; text: string } | { kind: 'atom'; value: string }

/** Attributes as `name=value`, sorted; TinyMCE's own data-mce-* markers are ignored. */
function plainAttributes(element: Element, skip: string[] = []): string[] {
  return [...element.attributes]
    .filter((attribute) => !skip.includes(attribute.name) && !attribute.name.startsWith('data-mce-'))
    .map((attribute) => `${attribute.name}=${attribute.value.trim()}`)
    .sort()
}

/** Inline style split into marks (what TipTap keeps on text) and the rest. */
function styleMarks(element: HTMLElement): { marks: string[]; rest: string[]; align: string | null } {
  const marks: string[] = []
  const rest: string[] = []
  let align: string | null = null
  const style = element.style
  for (let index = 0; index < style.length; index++) {
    const name = style[index]
    const value = style.getPropertyValue(name).trim()
    if (value === 'initial' && name.startsWith('text-decoration-')) continue
    if (name === 'text-align') align = value
    else if (name === 'color') marks.push(`color:${value}`)
    else if (name === 'background-color') marks.push(`bg:${value}`)
    else if (name === 'font-family') marks.push(`font:${value}`)
    else if (name === 'font-size') marks.push(`size:${value}`)
    else if (name === 'line-height') marks.push(`line:${value}`)
    else if (name === 'font-weight' && /^(bold(er)?|[5-9]\d{2,})$/.test(value)) marks.push('bold')
    else if (name === 'font-style' && value === 'italic') marks.push('italic')
    else if (name === 'text-decoration-line' && (value.includes('underline') || value.includes('line-through'))) {
      if (value.includes('underline')) marks.push('underline')
      if (value.includes('line-through')) marks.push('strike')
    } else rest.push(`${name}:${value}`)
  }
  return { marks, rest, align }
}

class Canonicaliser {
  tokens: Token[] = []

  run(body: HTMLElement): string[] {
    this.flow(body, [], false)
    return this.tokens.map((token) => (token.kind === 'text' ? `T[${token.marks}]${JSON.stringify(token.text)}` : token.value))
  }

  /** Children of a block: inline runs become an implicit paragraph in flow containers. */
  private flow(element: Element, marks: string[], inPre: boolean) {
    const flowing = FLOW_CONTAINERS.has(element.tagName)
    let run: ChildNode[] = []
    const flush = () => {
      if (run.length === 0) return
      const start = this.tokens.length
      this.tokens.push({ kind: 'atom', value: '<p>' })
      run.forEach((node) => this.inline(node, marks, inPre))
      if (this.trimBlock(start + 1)) this.tokens.push({ kind: 'atom', value: '</p>' })
      else this.tokens.length = start
      run = []
    }
    element.childNodes.forEach((node) => {
      if (node.nodeType === Node.COMMENT_NODE) {
        // Comments do not show, but e-mail clients can read some (Outlook): keep them in source mode.
        flush()
        this.tokens.push({ kind: 'atom', value: '?comment' })
        return
      }
      const isBlock = node instanceof Element && (BLOCKS.has(node.tagName) || TRANSPARENT.has(node.tagName) || !this.isInline(node))
      if (isBlock) {
        flush()
        this.block(node as Element, marks, inPre)
      } else if (flowing) {
        run.push(node)
      } else if (node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').replace(COLLAPSE, '') === '') {
        // Whitespace between list items, rows and cells.
      } else {
        // Inline content where only blocks belong (e.g. text directly in <ul>): keep it as is.
        run.push(node)
      }
    })
    flush()
  }

  private isInline(element: Element): boolean {
    return element.tagName in INLINE_MARKS || ['A', 'SPAN', 'BR', 'IMG', 'FONT', 'SUB', 'SUP', 'MARK', 'SMALL', 'BIG', 'ABBR'].includes(element.tagName)
  }

  private block(element: Element, marks: string[], inPre: boolean) {
    if (TRANSPARENT.has(element.tagName)) {
      const extra = plainAttributes(element)
      if (extra.length) this.tokens.push({ kind: 'atom', value: `?${element.tagName}(${extra.join(' ')})` })
      this.flow(element, marks, inPre)
      return
    }
    const tag = element.tagName
    if (!BLOCKS.has(tag)) {
      // div, section, centre…: TipTap has no such block.
      this.tokens.push({ kind: 'atom', value: `?<${tag} ${plainAttributes(element).join(' ')}>` })
      this.flow(element, marks, inPre)
      this.tokens.push({ kind: 'atom', value: `?</${tag}>` })
      return
    }
    const html = element as HTMLElement
    const { rest, align, marks: styleOnBlock } = styleMarks(html)
    const attrs = plainAttributes(element, ['style'])
      .filter((attr) => !(tag === 'OL' && attr === 'start=1'))
      .filter((attr) => !((tag === 'TD' || tag === 'TH') && (attr === 'colspan=1' || attr === 'rowspan=1')))
    // Text styles on a block (e.g. <p style="color:red">) are not kept by TipTap.
    const extras = [...attrs, ...rest.map((part) => `style:${part}`), ...styleOnBlock.map((mark) => `style-mark:${mark}`)]
    if (align && !['left', 'center', 'right', 'justify'].includes(align)) extras.push(`align:${align}`)
    else if (align) extras.push(`align=${align}`)
    if (tag === 'HR') {
      this.tokens.push({ kind: 'atom', value: `<hr ${extras.join(' ')}>` })
      return
    }
    const open = `<${tag.toLowerCase()}${extras.length ? ' ' + extras.sort().join(' ') : ''}>`
    if (tag === 'P' || /^H\d$/.test(tag) || tag === 'PRE') {
      const start = this.tokens.length
      this.tokens.push({ kind: 'atom', value: open })
      element.childNodes.forEach((node) => {
        if (node instanceof Element && (BLOCKS.has(node.tagName) || !this.isInline(node))) this.block(node, marks, tag === 'PRE' || inPre)
        else this.inline(node, marks, tag === 'PRE' || inPre)
      })
      // An empty paragraph is saved as <p>&nbsp;</p> (as TinyMCE does), so it keeps its line.
      if (!this.trimBlock(start + 1) && tag === 'P') this.tokens.push({ kind: 'text', marks: '', text: '\u00a0' })
      this.tokens.push({ kind: 'atom', value: `</${tag.toLowerCase()}>` })
      return
    }
    this.tokens.push({ kind: 'atom', value: open })
    this.flow(element, marks, inPre)
    this.tokens.push({ kind: 'atom', value: `</${tag.toLowerCase()}>` })
  }

  private inline(node: ChildNode, marks: string[], inPre: boolean) {
    if (node.nodeType === Node.TEXT_NODE) {
      this.text(node.textContent ?? '', marks, inPre, node.previousSibling)
      return
    }
    if (node.nodeType === Node.COMMENT_NODE) {
      this.tokens.push({ kind: 'atom', value: '?comment' })
      return
    }
    if (!(node instanceof HTMLElement)) return
    const tag = node.tagName
    if (tag === 'BR') {
      this.tokens.push({ kind: 'atom', value: '<br>' })
      return
    }
    if (tag === 'IMG') {
      const { rest } = styleMarks(node)
      this.tokens.push({ kind: 'atom', value: `<img ${[...plainAttributes(node, ['style']), ...rest.map((part) => `style:${part}`)].join(' ')}>` })
      return
    }
    const style = styleMarks(node)
    const added: string[] = [...style.marks, ...style.rest.map((part) => `style:${part}`)]
    if (style.align) added.push(`inline-align:${style.align}`)
    if (tag in INLINE_MARKS) {
      if (!(tag === 'CODE' && inPre)) added.push(INLINE_MARKS[tag])
      added.push(...plainAttributes(node, ['style']).map((attr) => `${tag}:${attr}`))
    } else if (tag === 'A') {
      added.push(`link(${plainAttributes(node, ['style']).join(' ')})`)
    } else if (tag === 'SPAN') {
      added.push(...plainAttributes(node, ['style']).map((attr) => `span:${attr}`))
    } else {
      // font, sub, sup, mark…: not kept by the editor.
      added.push(`?${tag}(${plainAttributes(node, ['style']).join(' ')})`)
    }
    const next = [...new Set([...marks, ...added])].sort()
    const tokens = this.tokens.length
    const last = this.tokens[tokens - 1]
    const lastText = last?.kind === 'text' ? last.text : null
    node.childNodes.forEach((child) => {
      if (child instanceof Element && (BLOCKS.has(child.tagName) || !this.isInline(child))) this.block(child, next, inPre)
      else this.inline(child, next, inPre)
    })
    // An empty element with attributes (an anchor such as <a id="top"></a>, an empty link)
    // shows nothing, but the editor would drop it: keep such text in source mode.
    const empty = this.tokens.length === tokens && (last?.kind !== 'text' || last.text === lastText)
    const attributes = plainAttributes(node).filter((attribute) => attribute !== 'style=')
    if (empty && attributes.length > 0) this.tokens.push({ kind: 'atom', value: `?empty<${tag} ${attributes.join(' ')}>` })
  }

  private text(raw: string, marks: string[], inPre: boolean, previous: ChildNode | null) {
    let text = inPre ? raw : raw.replace(COLLAPSE, ' ')
    if (!inPre && text.startsWith(' ')) {
      const last = this.tokens[this.tokens.length - 1]
      const atStart = !last || last.kind === 'atom'
      const afterSpace = last?.kind === 'text' && last.text.endsWith(' ')
      if (atStart || afterSpace || previous?.nodeName === 'BR') text = text.slice(1)
    }
    if (text === '') return
    const key = marks.join(',')
    const last = this.tokens[this.tokens.length - 1]
    if (last?.kind === 'text' && last.marks === key) last.text += text
    else this.tokens.push({ kind: 'text', marks: key, text })
  }

  /** Drops the trailing space of a block; true when the block has content. */
  private trimBlock(from: number): boolean {
    const last = this.tokens[this.tokens.length - 1]
    if (this.tokens.length > from && last.kind === 'text') {
      last.text = last.text.replace(/ $/, '')
      if (last.text === '') this.tokens.pop()
    }
    return this.tokens.length > from
  }
}

/** The canonical tokens of an HTML string (tags, attributes and text that show). */
export function canonicalHtml(html: string): string[] {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}</body>`, 'text/html')
  return new Canonicaliser().run(doc.body)
}

export interface HtmlAnalysis {
  /** What the editor would save once the user edits (before any edit). */
  output: string
  /** True when the editor shows everything the HTML has. */
  lossless: boolean
  /** First difference, for checks. */
  difference: string | null
}

export function compareHtml(original: string, output: string): string | null {
  if (original.trim() === '') return null
  const before = canonicalHtml(original)
  const after = canonicalHtml(output)
  const length = Math.max(before.length, after.length)
  for (let index = 0; index < length; index++) {
    if (before[index] !== after[index]) return `#${index}: ${before[index] ?? '(end)'} → ${after[index] ?? '(end)'}`
  }
  return null
}

/** Loads HTML into a throwaway editor and reports what would be lost. */
export function analyseHtml(html: string, editor?: Editor): HtmlAnalysis {
  const own = editor ?? new Editor({ extensions: richTextExtensions(), content: '' })
  try {
    own.commands.setContent(html, { emitUpdate: false })
    const output = serializeEditor(own)
    const difference = compareHtml(html, output)
    return { output, lossless: difference === null, difference }
  } finally {
    if (!editor) own.destroy()
  }
}
