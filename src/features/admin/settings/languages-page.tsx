import { useState } from 'react'
import { Languages, Loader2, Plus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { ComboboxField, FormAlert, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { EmptyState, ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill, SwitchLabel } from '@/components/status-pill'
import { CELL_MUTED } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { LanguageRow } from './api'

/** /admin/languages (Blade: admin/settings/Language): the languages people can pick, and their translations. */
export function LanguagesPage() {
  const can = useCan()
  const query = useApiGet<LanguageRow[]>('/admin/languages')
  const status = useApiAction(({ code, on }: { code: string; on: boolean }) => ['post', `/admin/languages/${code}/status`, { status: on }], ['admin'])
  const remove = useApiAction((code: string) => ['delete', `/admin/languages/${code}`], ['admin'])
  const [adding, setAdding] = useState(false)
  const languages = query.data

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Languages"
        description="People choose their language on their account page. A new language starts as a copy of English."
        actions={
          can('new languages') && (
            <Button onClick={() => setAdding(true)}>
              <Plus />
              Add language
            </Button>
          )
        }
      />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {languages && languages.length === 0 && (
        <div className="glass-panel rounded-xl">
          <EmptyState title="No language is added." />
        </div>
      )}
      {languages && languages.length > 0 && (
        <div className="glass-panel rounded-xl py-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Language</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Used by</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-0">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {languages.map((language) => (
                <TableRow key={language.code}>
                  <TableCell className="pl-5">
                    <span className="flex items-center gap-2 font-medium text-ink">
                      {language.name}
                      {language.is_default && (
                        <StatusPill size="sm" tone="brand">
                          Default
                        </StatusPill>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-body text-ink">
                    {language.code} <span className={CELL_MUTED}>· {language.iso_code}</span>
                  </TableCell>
                  <TableCell className={CELL_MUTED}>{language.users ? plural(language.users, 'person', 'people') : 'Nobody'}</TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {can('manage languages') && (
                        <Switch
                          checked={language.status}
                          disabled={status.isPending || (language.status && !!language.locked)}
                          title={language.status && language.locked ? language.locked : undefined}
                          aria-label={`${language.name} can be chosen`}
                          onCheckedChange={(on) => status.mutate({ code: language.code, on }, toastHandlers())}
                        />
                      )}
                      <SwitchLabel on={language.status}>{language.status ? 'On' : 'Off'}</SwitchLabel>
                    </span>
                  </TableCell>
                  <TableCell>
                    <RowActions
                      label={`Actions for ${language.name}`}
                      deleteAction={
                        can('delete languages')
                          ? {
                              title: `Delete ${language.name}?`,
                              description: `${language.users ? `${plural(language.users, 'person', 'people')} using it switch to English. ` : ''}Its translation files stay on the server.`,
                              disabledReason: language.locked ?? undefined,
                              pending: remove.isPending,
                              onConfirm: (close) => remove.mutate(language.code, toastHandlers(close)),
                            }
                          : undefined
                      }
                    >
                      {can('manage languages') && language.has_files && (
                        <RowActionsItem icon={Languages} to={`/admin/languages/${language.code}/translations`}>
                          Edit translations
                        </RowActionsItem>
                      )}
                    </RowActions>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="px-5 pt-2 text-meta text-ink-muted">{formatNumber(languages.filter((item) => item.status).length)} on</p>
        </div>
      )}
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-md">{adding && <LanguageForm onDone={() => setAdding(false)} />}</DialogContent>
      </Dialog>
    </>
  )
}

interface Values {
  language: string
  country: string
  status: boolean
}

function LanguageForm({ onDone }: { onDone: () => void }) {
  const [formError, setFormError] = useState<string | null>(null)
  const options = useApiGet<{ value: string; label: string }[]>('/admin/languages/options')
  const create = useApiAction((body: Values) => ['post', '/admin/languages', body], ['admin'])
  const form = useForm<Values>({ defaultValues: { language: '', country: '', status: true } })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    create.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        onDone()
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Add a language</DialogTitle>
        <DialogDescription>It starts with the English text; translate it afterwards.</DialogDescription>
      </DialogHeader>
      <FormAlert message={formError} />
      <ComboboxField
        control={form.control}
        name="language"
        label="Language"
        required
        options={(options.data ?? []).map((item) => ({ ...item, hint: item.value }))}
        placeholder={options.isLoading ? 'Loading…' : 'Choose a language'}
      />
      <TextField control={form.control} name="country" label="Flag country" required maxLength={2} placeholder="e.g. TZ" description="Two-letter country code of the flag shown beside it." />
      <SwitchField control={form.control} name="status" label="People can choose it" />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending && <Loader2 className="animate-spin" />}
          Add language
        </Button>
      </DialogFooter>
    </form>
  )
}
