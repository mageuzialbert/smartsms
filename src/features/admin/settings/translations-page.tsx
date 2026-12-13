import { useMemo, useRef, useState } from 'react'
import { Download, Loader2, Upload } from 'lucide-react'
import { useParams } from 'react-router'
import { toast } from 'sonner'

import { SearchInput } from '@/components/filter-select'
import { PageHeader } from '@/components/page-header'
import { EmptyState, ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet } from '@/lib/resource'

import { changedStrings, filterEntries, parseTranslationFile, type TranslationEntry } from './api'

const PAGE = 40

interface Translations {
  language: { code: string; name: string }
  entries: TranslationEntry[]
}

/** /admin/languages/:code/translations (Blade: admin/settings/Language/show): every string of one language, beside the English. */
export function TranslationsPage() {
  const { code = '' } = useParams()
  const query = useApiGet<Translations>(`/admin/languages/${code}/translations`)

  return (
    <>
      <PageHeader
        eyebrow="Languages"
        title={query.data ? `${query.data.language.name} translations` : 'Translations'}
        description="Change any text; words in {braces} are filled in by the platform and must stay as they are."
      />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {query.data && <Editor key={query.dataUpdatedAt} code={code} data={query.data} />}
    </>
  )
}

function Editor({ code, data }: { code: string; data: Translations }) {
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [page, setPage] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const save = useApiAction((strings: Record<string, string>) => ['put', `/admin/languages/${code}/translations`, { strings }], ['admin'])

  const shown = useMemo(() => filterEntries(data.entries, edits, search, onlyMissing), [data.entries, edits, search, onlyMissing])
  const changes = useMemo(() => changedStrings(data.entries, edits), [data.entries, edits])
  const changed = Object.keys(changes).length
  const pages = Math.max(1, Math.ceil(shown.length / PAGE))
  const current = Math.min(page, pages - 1)
  const rows = shown.slice(current * PAGE, current * PAGE + PAGE)

  const exportFile = () => {
    const strings = Object.fromEntries(data.entries.map((entry) => [entry.key, edits[entry.key] ?? entry.value]))
    const url = URL.createObjectURL(new Blob([JSON.stringify(strings, null, 2)], { type: 'application/json' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `translations-${code}.json` })
    link.click()
    URL.revokeObjectURL(url)
  }

  const importFile = async (file: File) => {
    try {
      const { strings, ignored } = parseTranslationFile(await file.text(), new Set(data.entries.map((entry) => entry.key)))
      setEdits((current) => ({ ...current, ...strings }))
      toast.success(`${plural(Object.keys(strings).length, 'text')} loaded${ignored ? ` (${formatNumber(ignored)} unknown keys ignored)` : ''}. Review them, then save.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'This file could not be read.')
    }
  }

  return (
    <div className="grid gap-4">
      <section className="glass-panel flex flex-wrap items-center gap-3 rounded-xl p-4">
        <SearchInput
          value={search}
          onChange={(value) => (setSearch(value), setPage(0))}
          placeholder="Search keys, translations or English"
          className="min-w-64 flex-1"
        />
        <label className="flex items-center gap-2 text-body text-ink">
          <Checkbox checked={onlyMissing} onCheckedChange={(on) => (setOnlyMissing(on === true), setPage(0))} />
          Only untranslated
        </label>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={exportFile}>
            <Download />
            Export
          </Button>
          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload />
            Import
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void importFile(file)
            }}
          />
        </div>
      </section>

      <section className="glass-panel rounded-xl">
        {rows.length === 0 ? (
          <EmptyState title={search || onlyMissing ? 'No text matches.' : 'This language has no text.'} />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((entry) => {
              const value = edits[entry.key] ?? entry.value
              return (
                <li key={entry.key} className="grid gap-2 p-4 md:grid-cols-2 md:gap-4">
                  <div className="grid min-w-0 content-start gap-1">
                    <code className="truncate font-mono text-meta text-ink-muted" title={entry.key}>
                      {entry.key}
                    </code>
                    <p className="text-body break-words text-ink">{entry.english || <span className="text-ink-soft">No English text</span>}</p>
                  </div>
                  <Textarea
                    aria-label={`Translation of ${entry.key}`}
                    value={value}
                    rows={Math.min(6, Math.max(1, Math.ceil(value.length / 60)))}
                    onChange={(event) => setEdits((current) => ({ ...current, [entry.key]: event.target.value }))}
                    className={changes[entry.key] !== undefined ? 'border-brand-500' : undefined}
                  />
                </li>
              )
            })}
          </ul>
        )}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <span className="text-meta text-ink-muted">
            {formatNumber(shown.length)} of {formatNumber(data.entries.length)} texts · page {current + 1} of {pages}
          </span>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" disabled={current === 0} onClick={() => setPage(current - 1)}>
              Previous
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
              Next
            </Button>
          </div>
        </footer>
      </section>

      <div className="sticky bottom-0 z-20 -mx-4 -mb-4 flex items-center justify-end gap-3 border-t border-line bg-canvas px-4 py-3 md:-mx-6 md:-mb-6 md:px-6">
        <span className="mr-auto text-meta text-ink-muted">{changed ? `${plural(changed, 'unsaved change')}` : 'No unsaved changes'}</span>
        <Button type="button" variant="ghost" disabled={!changed || save.isPending} onClick={() => setEdits({})}>
          Discard
        </Button>
        <Button type="button" disabled={!changed || save.isPending} onClick={() => save.mutate(changes, toastHandlers())}>
          {save.isPending && <Loader2 className="animate-spin" />}
          Save {changed ? plural(changed, 'change') : 'changes'}
        </Button>
      </div>
    </div>
  )
}
