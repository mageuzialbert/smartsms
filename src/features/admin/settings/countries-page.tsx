import { useState } from 'react'
import { Loader2, Plus, Power, PowerOff, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { ColumnDef } from '@tanstack/react-table'

import { ConfirmButton } from '@/components/confirm-button'
import { DataTable } from '@/components/data-table'
import { ComboboxField, FormAlert, FormGrid, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { RowActions } from '@/components/row-actions'
import { BulkBar, selectColumn } from '@/components/selection'
import { SwitchLabel } from '@/components/status-pill'
import { CELL_MUTED } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { useListSelection, useListState } from '@/hooks/use-list-state'
import { formatNumber, plural } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet, useApiList } from '@/lib/resource'

import type { CountryOption, CountryRow } from './api'

const getId = (row: CountryRow) => row.uid

/** /admin/countries (Blade: admin/settings/Countries): the countries customers can send to. */
export function CountriesPage() {
  const list = useListState({ defaultSort: 'name', filterKeys: ['status'] })
  const query = useApiList<CountryRow>('/admin/countries', list.params)
  const rows = query.data?.data
  const meta = query.data?.meta as (NonNullable<typeof query.data>['meta'] & { active?: number }) | undefined
  const { selected, setSelected, clear } = useListSelection(list.params, rows, getId)
  const batch = useApiAction((body: { action: 'enable' | 'disable' | 'destroy'; ids: string[] }) => ['post', '/admin/countries/batch', body], ['admin'])
  const status = useApiAction(({ uid, on }: { uid: string; on: boolean }) => ['post', `/admin/countries/${uid}/status`, { status: on }], ['admin'])
  const remove = useApiAction((uid: string) => ['delete', `/admin/countries/${uid}`], ['admin'])
  const [adding, setAdding] = useState(false)

  const columns: ColumnDef<CountryRow>[] = [
    selectColumn({ rows: rows ?? [], getId, getLabel: (row) => row.name, selected, onChange: setSelected, noun: 'countries' }),
    { id: 'name', header: 'Country', enableSorting: true, cell: ({ row: { original } }) => <span className="font-medium text-ink">{original.name}</span> },
    { id: 'iso_code', header: 'ISO code', enableSorting: true, cell: ({ row: { original } }) => <span className="font-mono text-body text-ink">{original.iso_code}</span> },
    { id: 'country_code', header: 'Dialling code', enableSorting: true, cell: ({ row: { original } }) => <span className={CELL_MUTED}>+{original.country_code}</span> },
    {
      id: 'status',
      header: 'Status',
      enableSorting: true,
      cell: ({ row: { original } }) => (
        <span className="flex items-center gap-2">
          <Switch
            checked={original.status}
            disabled={status.isPending}
            aria-label={`Customers can send to ${original.name}`}
            onCheckedChange={(on) => status.mutate({ uid: original.uid, on }, toastHandlers())}
          />
          <SwitchLabel on={original.status}>{original.status ? 'On' : 'Off'}</SwitchLabel>
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <RowActions
          label={`Actions for ${original.name}`}
          deleteAction={{
            title: `Delete ${original.name}?`,
            description: 'It is also taken out of every plan. Customers can no longer send to it.',
            pending: remove.isPending,
            onConfirm: (close) => remove.mutate(original.uid, toastHandlers(close)),
          }}
        />
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Countries"
        description={meta ? `${formatNumber(meta.active ?? 0)} of ${formatNumber(meta.total)} countries are on. Plans set the price for each.` : 'The countries customers can send to.'}
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus />
            Add country
          </Button>
        }
      />
      <DataTable
        columns={columns}
        rows={rows}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        {...list.table}
        emptyTitle={list.filtered ? 'No country matches your search.' : 'No country is added yet.'}
        getRowId={getId}
        itemNoun="countries"
        toolbar={
          selected.length > 0 ? (
            <BulkBar count={selected.length} noun="countries" onClear={clear}>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => batch.mutate({ action: 'enable', ids: selected }, toastHandlers(clear))}>
                <Power />
                Turn on
              </Button>
              <Button size="sm" variant="outline" disabled={batch.isPending} onClick={() => batch.mutate({ action: 'disable', ids: selected }, toastHandlers(clear))}>
                <PowerOff />
                Turn off
              </Button>
              <ConfirmButton
                title={`Delete ${plural(selected.length, 'country', 'countries')}?`}
                description="They are also taken out of every plan."
                pending={batch.isPending}
                onConfirm={(close) => batch.mutate({ action: 'destroy', ids: selected }, toastHandlers(() => (clear(), close())))}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
            </BulkBar>
          ) : (
            <ListToolbar
              list={list}
              placeholder="Search by name, ISO or dialling code"
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  allLabel: 'Any status',
                  options: [
                    { value: 'active', label: 'On' },
                    { value: 'inactive', label: 'Off' },
                  ],
                },
              ]}
            />
          )
        }
      />
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-lg">{adding && <CountryForm onDone={() => setAdding(false)} />}</DialogContent>
      </Dialog>
    </>
  )
}

interface Values {
  name: string
  iso_code: string
  country_code: string
  status: boolean
}

function CountryForm({ onDone }: { onDone: () => void }) {
  const [formError, setFormError] = useState<string | null>(null)
  const options = useApiGet<CountryOption[]>('/admin/countries/options')
  const create = useApiAction((body: Values) => ['post', '/admin/countries', body], ['admin'])
  const form = useForm<Values>({ defaultValues: { name: '', iso_code: '', country_code: '', status: true } })
  const choices = (options.data ?? []).map((country) => ({ value: country.name, label: country.name, hint: `${country.iso_code} · +${country.country_code}` }))

  const pick = (name: string) => {
    const country = options.data?.find((item) => item.name === name)
    if (country) {
      form.setValue('iso_code', country.iso_code, { shouldDirty: true })
      form.setValue('country_code', country.country_code, { shouldDirty: true })
    }
  }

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
        <DialogTitle>Add a country</DialogTitle>
        <DialogDescription>Pick one from the list; its codes are filled in for you.</DialogDescription>
      </DialogHeader>
      <FormAlert message={formError} />
      <ComboboxField
        control={form.control}
        name="name"
        label="Country"
        required
        options={choices}
        placeholder={options.isLoading ? 'Loading…' : 'Choose a country'}
        onValueChange={pick}
      />
      <FormGrid columns={2}>
        <TextField control={form.control} name="iso_code" label="ISO code" required maxLength={2} placeholder="TZ" />
        <TextField control={form.control} name="country_code" label="Dialling code" required maxLength={3} inputMode="numeric" placeholder="255" />
      </FormGrid>
      <SwitchField control={form.control} name="status" label="Customers can send to it" />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending && <Loader2 className="animate-spin" />}
          Add country
        </Button>
      </DialogFooter>
    </form>
  )
}
