import { useRef, useState } from 'react'
import { FileSpreadsheet, Loader2, Upload } from 'lucide-react'
import type { UseFormReturn } from 'react-hook-form'

import { FormGrid, FormSection, SelectField, TextField } from '@/components/form/form-kit'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { errorMessage } from '@/lib/api'
import { formatNumber } from '@/lib/format'
import { useApiAction } from '@/lib/resource'

import { guessPhoneColumn, type Channel, type UploadedList } from './api'
import type { ComposerValues } from './payload'

/**
 * Send using file, step one: upload a CSV or Excel list, see its first rows
 * and say which column holds the phone numbers.
 */
export function FileStep({
  channel,
  form,
  upload,
  onUpload,
}: {
  channel: Channel
  form: UseFormReturn<ComposerValues>
  upload: UploadedList | null
  onUpload: (list: UploadedList | null) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [header, setHeader] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const send = useApiAction((body: FormData) => ['post', `/compose/${channel}/file`, body], [])

  const choose = (file: File | undefined) => {
    if (!file) return
    setError(null)
    const body = new FormData()
    body.append('import_file', file)
    body.append('header', header ? '1' : '0')
    send.mutate(body, {
      onSuccess: (result) => {
        const list = result.data as UploadedList
        onUpload(list)
        form.setValue('phone_column', String(guessPhoneColumn(list.preview, list.header)))
        if (!form.getValues('name')) form.setValue('name', file.name.replace(/\.[^.]+$/, ''))
      },
      onError: (failure) => {
        onUpload(null)
        setError(errorMessage(failure))
      },
    })
    if (input.current) input.current.value = ''
  }

  const columns = upload
    ? Array.from({ length: upload.columns }, (_, index) => {
        const title = upload.header ? upload.preview[0]?.[index] : undefined
        const sample = upload.preview[upload.header ? 1 : 0]?.[index]
        return { value: String(index), label: `Column ${index + 1}${title ? ` · ${title}` : sample ? ` · ${sample}` : ''}` }
      })
    : []

  return (
    <FormSection title="List of numbers" icon={FileSpreadsheet} description="A CSV or Excel file with one number per row.">
      <div className="grid gap-4">
        <TextField control={form.control} name="name" label="Campaign name" required placeholder="e.g. December offers" />
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line bg-card px-4 py-4">
          <input ref={input} type="file" accept=".csv,.xls,.xlsx,text/csv" className="sr-only" id="list-file" onChange={(event) => choose(event.target.files?.[0])} />
          <Button type="button" variant="outline" disabled={send.isPending} onClick={() => input.current?.click()}>
            {send.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
            {upload ? 'Upload another file' : 'Choose a file'}
          </Button>
          <div className="flex items-center gap-2">
            <Switch id="list-header" checked={header} onCheckedChange={setHeader} />
            <Label htmlFor="list-header" className="text-body text-ink">
              The first row holds column names
            </Label>
          </div>
          {upload && <span className="text-meta text-ink-muted">{formatNumber(upload.total)} rows</span>}
        </div>
        {error && <p className="text-meta font-medium text-destructive">{error}</p>}
        {upload && (
          <>
            <div className="overflow-x-auto rounded-xl border border-line bg-card">
              <Table>
                {upload.header && (
                  <TableHeader>
                    <TableRow>
                      {upload.preview[0]?.map((cell, index) => (
                        <TableHead key={index}>{cell || `Column ${index + 1}`}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                )}
                <TableBody>
                  {upload.preview.slice(upload.header ? 1 : 0).map((row, rowIndex) => (
                    <TableRow key={rowIndex}>
                      {row.map((cell, index) => (
                        <TableCell key={index} className="tabular-nums">
                          {cell}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <FormGrid columns={2}>
              <SelectField control={form.control} name="phone_column" label="Phone numbers are in" required options={columns} />
            </FormGrid>
          </>
        )}
      </div>
    </FormSection>
  )
}
