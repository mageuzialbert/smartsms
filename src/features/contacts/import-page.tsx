import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { ArrowLeft, ClipboardPaste, FileSpreadsheet, Loader2, Upload } from 'lucide-react'
import { Link, NavLink, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { FormAlert, FormSection, fieldControl } from '@/components/form/form-kit'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Stepper } from '@/components/steps'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { errorMessage } from '@/lib/api'
import { formatNumber, plural } from '@/lib/format'
import { cn } from '@/lib/utils'

import {
  DELIMITER_OPTIONS,
  useGroup,
  usePasteImport,
  useRunImport,
  useUploadImport,
  type Delimiter,
  type GroupDetail,
  type UploadedImport,
} from './api'
import { countNumbers } from './helpers'

const SKIP = '__skip__'
const MAX_MB = 50

/**
 * /contacts/:uid/import (a CSV or Excel file) and /contacts/:uid/paste-text
 * (numbers typed or pasted): the two ways to add many contacts at once.
 */
export function ImportPage({ mode }: { mode: 'file' | 'paste' }) {
  const { uid = '' } = useParams()
  const group = useGroup(uid)

  if (group.isLoading) return <PageSkeleton />
  if (group.error || !group.data) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={group.error} onRetry={() => group.refetch()} />
      </div>
    )
  }

  const tab = (active: boolean) =>
    cn(
      'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-body font-medium transition-colors',
      active ? 'bg-card font-semibold text-ink shadow-xs' : 'text-ink-muted hover:text-ink',
    )

  return (
    <>
      <div className="mb-4">
        <Link to={`/contacts/${uid}/show`} className="mb-2 inline-flex items-center gap-1 text-meta font-medium text-ink-muted hover:text-ink">
          <ArrowLeft className="size-3.5" />
          {group.data.name}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Import contacts</h1>
          <nav aria-label="Import method" className="flex gap-1 rounded-xl bg-raised p-1">
            <NavLink to={`/contacts/${uid}/import`} className={({ isActive }) => tab(isActive)} end>
              <FileSpreadsheet className="size-4" />
              From a file
            </NavLink>
            <NavLink to={`/contacts/${uid}/paste-text`} className={({ isActive }) => tab(isActive)}>
              <ClipboardPaste className="size-4" />
              Paste numbers
            </NavLink>
          </nav>
        </div>
      </div>
      {mode === 'file' ? <FileImport group={group.data} /> : <PasteImport group={group.data} />}
    </>
  )
}

// ── From a file ──────────────────────────────────────────────────────────────

function FileImport({ group }: { group: GroupDetail }) {
  const [uploaded, setUploaded] = useState<UploadedImport | null>(null)
  return (
    <div className="mx-auto grid max-w-5xl gap-4">
      <Stepper
        label="Import steps"
        steps={[
          { title: 'Upload the file', state: uploaded ? 'done' : 'current' },
          { title: 'Match the columns', state: uploaded ? 'current' : 'upcoming' },
          { title: 'Import', state: 'upcoming' },
        ]}
      />
      {uploaded ? (
        <MatchColumns group={group} uploaded={uploaded} onBack={() => setUploaded(null)} />
      ) : (
        <UploadStep group={group} onUploaded={setUploaded} />
      )}
    </div>
  )
}

function UploadStep({ group, onUploaded }: { group: GroupDetail; onUploaded: (result: UploadedImport) => void }) {
  const upload = useUploadImport(group.uid)
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = (file: File | undefined) => {
    if (!file) return
    setError(null)
    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      setError('Choose a .csv or .xlsx file.')
      return
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`The file is larger than ${MAX_MB} MB.`)
      return
    }
    upload.mutate(file, {
      onSuccess: onUploaded,
      onError: (failure) => setError(errorMessage(failure)),
    })
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    send(event.dataTransfer.files[0])
  }

  return (
    <FormSection
      title="Upload the file"
      icon={Upload}
      description={
        <>
          A .csv or .xlsx file with a header row. One column must hold the phone numbers, with country code. Columns can match:{' '}
          {group.fields.map((field) => field.label).join(', ')}.
        </>
      }
    >
      <FormAlert message={error} />
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'mt-3 flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors',
          dragging ? 'border-brand-600 bg-brand-50' : 'border-line bg-card/60',
        )}
      >
        <span className="flex size-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
          {upload.isPending ? <Loader2 className="size-5 animate-spin" /> : <FileSpreadsheet className="size-5" />}
        </span>
        <p className="text-body text-ink">{upload.isPending ? 'Reading the file…' : 'Drop the file here, or'}</p>
        <input
          ref={input}
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          aria-label="Contacts file"
          onChange={(event) => {
            send(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <Button type="button" disabled={upload.isPending} onClick={() => input.current?.click()}>
          Choose a file
        </Button>
        <p className="text-meta text-ink-soft">Up to {MAX_MB} MB.</p>
      </div>
    </FormSection>
  )
}

function MatchColumns({ group, uploaded, onBack }: { group: GroupDetail; uploaded: UploadedImport; onBack: () => void }) {
  const navigate = useNavigate()
  const run = useRunImport(group.uid)
  const [mapping, setMapping] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(uploaded.headers.map((header) => [header, uploaded.suggested[header] ?? null])),
  )
  const [error, setError] = useState<string | null>(null)
  const phone = group.fields.find((field) => field.is_phone)
  const chosen = Object.values(mapping).filter((value): value is string => value !== null)
  const missing = group.fields.filter((field) => (field.is_phone || field.required) && !chosen.includes(field.uid))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (phone && !chosen.includes(phone.uid)) {
      setError(`Match one column to ${phone.label}.`)
      return
    }
    if (new Set(chosen).size !== chosen.length) {
      setError('Two columns are matched to the same field.')
      return
    }
    run.mutate(
      { file: uploaded.file, mapping },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          navigate(`/contacts/${group.uid}/show?tab=imports`)
        },
        onError: (failure) => setError(errorMessage(failure)),
      },
    )
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <FormSection
        stacked
        title="Match the columns"
        icon={FileSpreadsheet}
        description={`${plural(uploaded.total, 'row')} found. Choose the field each column goes into, or skip it.`}
      >
        <FormAlert message={error} />
        <div className="mt-3 overflow-x-auto rounded-lg border border-line-soft">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Column in the file</TableHead>
                <TableHead>First rows</TableHead>
                <TableHead className="w-64">Goes into</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {uploaded.headers.map((header, index) => {
                const value = mapping[header] ?? null
                const usedElsewhere = new Set(Object.entries(mapping).filter(([key, other]) => key !== header && other).map(([, other]) => other))
                return (
                  <TableRow key={header}>
                    <TableCell className="font-semibold text-ink">{header}</TableCell>
                    <TableCell className="max-w-72 text-meta text-ink-muted">
                      <span className="block truncate">
                        {uploaded.preview
                          .map((row) => row[index])
                          .filter((cell) => cell !== undefined && cell !== '')
                          .join(' · ') || '—'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Label className="sr-only" htmlFor={`map-${index}`}>
                        Field for {header}
                      </Label>
                      <Select value={value ?? SKIP} onValueChange={(next) => setMapping((current) => ({ ...current, [header]: next === SKIP ? null : next }))}>
                        <SelectTrigger id={`map-${index}`} className={cn(fieldControl, 'w-full', !value && 'text-ink-soft')}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={SKIP}>Skip this column</SelectItem>
                          {group.fields.map((field) => (
                            <SelectItem key={field.uid} value={field.uid} disabled={usedElsewhere.has(field.uid)}>
                              {field.label}
                              {field.is_phone ? ' (required)' : ''}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
        {missing.length > 0 && (
          <p className="mt-3 text-meta text-warning">Not matched yet: {missing.map((field) => field.label).join(', ')}.</p>
        )}
      </FormSection>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onBack}>
          Choose another file
        </Button>
        <Button type="submit" disabled={run.isPending} className="h-10 min-w-40 rounded-xl px-5 font-bold">
          {run.isPending && <Loader2 className="animate-spin" />}
          Import {formatNumber(uploaded.total)} rows
        </Button>
      </div>
    </form>
  )
}

// ── Paste numbers ────────────────────────────────────────────────────────────

const MAX_PASTE = 1000

function PasteImport({ group }: { group: GroupDetail }) {
  const navigate = useNavigate()
  const paste = usePasteImport(group.uid)
  const [numbers, setNumbers] = useState('')
  const [delimiter, setDelimiter] = useState<Delimiter>('new_line')
  const [error, setError] = useState<string | null>(null)
  const count = countNumbers(numbers, delimiter)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (count === 0) {
      setError('Paste at least one number.')
      return
    }
    if (count > MAX_PASTE) {
      setError(`Paste at most ${formatNumber(MAX_PASTE)} numbers at a time, or import a file.`)
      return
    }
    paste.mutate(
      { numbers, delimiter },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          navigate(`/contacts/${group.uid}/show`)
        },
        onError: (failure) => setError(errorMessage(failure)),
      },
    )
  }

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-3xl gap-4">
      <FormSection
        title="Paste numbers"
        icon={ClipboardPaste}
        description="Phone numbers with country code. Numbers already in the group, blacklisted or not valid are skipped."
      >
        <div className="grid gap-4">
          <FormAlert message={error} />
          <div className="grid gap-1.5 sm:max-w-64">
            <Label htmlFor="paste-delimiter" className="text-body font-semibold text-ink">
              Numbers are separated by
            </Label>
            <Select value={delimiter} onValueChange={(value) => setDelimiter(value as Delimiter)}>
              <SelectTrigger id="paste-delimiter" className={cn(fieldControl, 'w-full')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DELIMITER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="paste-numbers" className="text-body font-semibold text-ink">
              Numbers
            </Label>
            <Textarea
              id="paste-numbers"
              value={numbers}
              onChange={(event) => setNumbers(event.target.value)}
              rows={10}
              placeholder={'255712345678\n255754000111'}
              className="rounded-lg border-input bg-card font-mono text-body"
            />
            <p className={cn('text-meta tabular-nums', count > MAX_PASTE ? 'font-medium text-destructive' : 'text-ink-soft')}>
              {plural(count, 'number')} · at most {formatNumber(MAX_PASTE)}
            </p>
          </div>
        </div>
      </FormSection>
      <div className="flex justify-end gap-2">
        <Button asChild variant="ghost">
          <Link to={`/contacts/${group.uid}/show`}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={paste.isPending} className="h-10 min-w-32 rounded-xl px-5 font-bold">
          {paste.isPending && <Loader2 className="animate-spin" />}
          Add numbers
        </Button>
      </div>
    </form>
  )
}
