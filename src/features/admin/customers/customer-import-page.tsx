import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Download, FileSpreadsheet, Loader2, Upload } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { FormAlert, FormSection, fieldControl } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { Stepper } from '@/components/steps'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { errorMessage } from '@/lib/api'
import { downloadFile } from '@/lib/download'
import { formatNumber, plural } from '@/lib/format'
import { toFormData, useApiAction } from '@/lib/resource'
import { cn } from '@/lib/utils'

import { missingFields, suggestMapping, type CustomerImportUpload } from '../api'

const SKIP = '__skip__'
const MAX_MB = 500

/** /admin/customers/import (Blade: admin/customer/import): upload a CSV, match its columns, import in the background. */
export function CustomerImportPage() {
  const [uploaded, setUploaded] = useState<CustomerImportUpload | null>(null)
  return (
    <>
      <PageHeader eyebrow="Customers" title="Import customers" />
      <div className="mx-auto grid max-w-5xl gap-4">
        <Stepper
          label="Import steps"
          steps={[
            { title: 'Upload the file', state: uploaded ? 'done' : 'current' },
            { title: 'Match the columns', state: uploaded ? 'current' : 'upcoming' },
            { title: 'Import', state: 'upcoming' },
          ]}
        />
        {uploaded ? <MatchColumns uploaded={uploaded} onBack={() => setUploaded(null)} /> : <UploadStep onUploaded={setUploaded} />}
      </div>
    </>
  )
}

function UploadStep({ onUploaded }: { onUploaded: (result: CustomerImportUpload) => void }) {
  const upload = useApiAction<FormData, CustomerImportUpload>((body) => ['post', '/admin/customers/import', body], [])
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = (file: File | undefined) => {
    if (!file) return
    setError(null)
    if (!/\.csv$/i.test(file.name)) {
      setError('Choose a .csv file.')
      return
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`The file is larger than ${MAX_MB} MB.`)
      return
    }
    upload.mutate(toFormData({ file }), {
      onSuccess: (result) => (result.data ? onUploaded(result.data) : setError(result.message)),
      onError: (failure) => setError(errorMessage(failure)),
    })
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    send(event.dataTransfer.files[0])
  }

  const sample = async () => {
    try {
      await downloadFile('/admin/customers/import/sample', undefined, 'customers-sample.csv')
    } catch (failure) {
      toast.error(errorMessage(failure))
    }
  }

  return (
    <FormSection
      title="Upload the file"
      icon={Upload}
      description="A .csv file with a header row. Every row needs a first name, email, password and phone number. Rows whose email already belongs to a customer update that customer; administrators' emails are skipped."
      action={
        <Button type="button" variant="outline" size="sm" onClick={sample}>
          <Download />
          Sample file
        </Button>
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
          accept=".csv,text/csv"
          className="sr-only"
          aria-label="Customers file"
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

function MatchColumns({ uploaded, onBack }: { uploaded: CustomerImportUpload; onBack: () => void }) {
  const navigate = useNavigate()
  const run = useApiAction((body: { file: string; mapping: Record<string, string | null> }) => ['post', '/admin/customers/import/run', body], ['admin'])
  const [mapping, setMapping] = useState(() => suggestMapping(uploaded.headers, uploaded.fields))
  const [error, setError] = useState<string | null>(null)
  const label = (value: string) => uploaded.fields.find((field) => field.value === value)?.label ?? value
  const missing = missingFields(mapping, uploaded.required)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (missing.length > 0) {
      setError(`Match a column to ${missing.map(label).join(', ')}.`)
      return
    }
    run.mutate(
      { file: uploaded.file, mapping },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          navigate('/admin/customers')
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
                <TableHead className="w-72">Goes into</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {uploaded.headers.map((header, index) => {
                const value = mapping[header] ?? null
                const usedElsewhere = new Set(Object.entries(mapping).filter(([key, other]) => key !== header && other).map(([, other]) => other))
                return (
                  <TableRow key={header}>
                    <TableCell className="font-semibold text-ink">{header}</TableCell>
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
                          {uploaded.fields.map((field) => (
                            <SelectItem key={field.value} value={field.value} disabled={usedElsewhere.has(field.value)}>
                              {field.label}
                              {uploaded.required.includes(field.value) ? ' (required)' : ''}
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
        {missing.length > 0 && <p className="mt-3 text-meta text-warning">Not matched yet: {missing.map(label).join(', ')}.</p>}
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
