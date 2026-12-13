import { useState } from 'react'
import { ShieldCheck, UserRound } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { FormActions, FormAlert, FormGrid, FormSection, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useApiAction, useApiGet } from '@/lib/resource'

import { permissionDefaults, togglePermissions, type PermissionGroup } from './permissions'
import type { SubAccountRow } from './sub-accounts-page'

type SubAccount = SubAccountRow & { permissions: string[] }

interface Values {
  first_name: string
  last_name: string
  email: string
  password: string
  password_confirmation: string
  permissions: string[]
}

/** /sub-accounts/create and /sub-accounts/:uid/show (Blade: customer/SubAccounts/create and show). */
export function SubAccountFormPage() {
  const { uid } = useParams()
  const groups = useApiGet<PermissionGroup[]>('/sub-accounts/permissions', undefined, { staleTime: 60_000 })
  const record = useApiGet<SubAccount>(uid ? `/sub-accounts/${uid}` : null)
  const error = groups.error ?? record.error
  const ready = groups.data && (!uid || record.data)

  return (
    <>
      <PageHeader eyebrow="Sub-accounts" title={uid ? (record.data?.name ?? 'Sub-account') : 'New sub-account'} />
      {(groups.isLoading || record.isLoading) && <PageSkeleton />}
      {error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={error} onRetry={() => (groups.error ? groups.refetch() : record.refetch())} />
        </div>
      )}
      {ready && <SubAccountForm groups={groups.data!} record={record.data} />}
    </>
  )
}

function SubAccountForm({ groups, record }: { groups: PermissionGroup[]; record?: SubAccount }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Partial<Values>) => ['post', record ? `/sub-accounts/${record.uid}` : '/sub-accounts', body], ['sub-accounts'])
  const form = useForm<Values>({
    defaultValues: {
      first_name: record?.first_name ?? '',
      last_name: record?.last_name ?? '',
      email: record?.email ?? '',
      password: '',
      password_confirmation: '',
      permissions: record ? record.permissions.filter((item) => item !== 'access_backend') : permissionDefaults(groups),
    },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body: Partial<Values> = { ...values, permissions: values.permissions }
    if (record || !values.password) {
      delete body.password
      delete body.password_confirmation
    }
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate('/sub-accounts')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      <FormSection
        title="Who"
        icon={UserRound}
        description={record ? undefined : 'Leave the password empty to email them an invitation to set their own.'}
      >
        <FormGrid columns={2}>
          <TextField control={form.control} name="first_name" label="First name" required autoComplete="off" />
          <TextField control={form.control} name="last_name" label="Last name" autoComplete="off" />
          <TextField control={form.control} name="email" label="Email" type="email" required autoComplete="off" className="sm:col-span-2" />
          {!record && (
            <>
              <TextField control={form.control} name="password" label="Password" type="password" autoComplete="new-password" />
              <TextField control={form.control} name="password_confirmation" label="Repeat password" type="password" autoComplete="new-password" />
            </>
          )}
        </FormGrid>
      </FormSection>

      <FormSection title="What they can do" icon={ShieldCheck} description="You can only give permissions you have yourself. Everyone can open the dashboard.">
        <Controller
          control={form.control}
          name="permissions"
          render={({ field, fieldState }) => {
            const value: string[] = field.value
            return (
              <div className="grid gap-5">
                {fieldState.error && <p className="text-meta font-medium text-destructive">{fieldState.error.message}</p>}
                {groups
                  .map((group) => ({ ...group, permissions: group.permissions.filter((item) => item.value !== 'access_backend') }))
                  .filter((group) => group.permissions.length > 0)
                  .map((group) => {
                    const values = group.permissions.map((item) => item.value)
                    const all = values.every((item) => value.includes(item))
                    return (
                      <fieldset key={group.category} className="grid gap-2">
                        <div className="flex items-center justify-between gap-3">
                          <legend className="text-body font-semibold text-ink">{group.category}</legend>
                          <Button type="button" size="sm" variant="ghost" onClick={() => field.onChange(togglePermissions(value, values, !all))}>
                            {all ? 'Clear' : 'All'}
                          </Button>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {group.permissions.map((item) => (
                            <label
                              key={item.value}
                              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-card px-3 py-2 text-body text-ink transition hover:border-input"
                            >
                              <Checkbox
                                checked={value.includes(item.value)}
                                onCheckedChange={(on) => field.onChange(togglePermissions(value, [item.value], on === true))}
                              />
                              {item.label}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )
                  })}
              </div>
            )
          }}
        />
      </FormSection>

      <FormActions cancelTo="/sub-accounts" submitting={save.isPending} submitLabel={record ? 'Save changes' : 'Add sub-account'} />
    </form>
  )
}
