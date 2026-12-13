import { useState } from 'react'
import { Lock, Search, ShieldCheck, Users } from 'lucide-react'
import { Controller, useForm, useWatch, type Control } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { FormActions, FormAlert, FormGrid, FormSection, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { StatusPill } from '@/components/status-pill'
import { CellStack } from '@/components/table-cells'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { togglePermissions } from '@/features/account/permissions'
import { plural } from '@/lib/format'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet } from '@/lib/resource'

import { QueryPanel } from '../sending/shared'
import { filterPermissionGroups, PORTAL_PERMISSION, type PermissionCatalog, type RoleDetail } from './api'

interface Values {
  name: string
  status: boolean
  permissions: string[]
}

/** /admin/roles/create (Blade: admin/AdminRoles/create). */
export function RoleCreatePage() {
  const catalog = useApiGet<PermissionCatalog>('/admin/roles/permissions', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Admin roles" title="New role" description="Pick what administrators with this role may do." />
      <QueryPanel query={catalog} />
      {catalog.data && <RoleForm catalog={catalog.data} />}
    </>
  )
}

/** /admin/roles/:uid/show (Blade: admin/AdminRoles/create with a role). */
export function RoleEditPage() {
  const { uid = '' } = useParams()
  const role = useApiGet<RoleDetail>(`/admin/roles/${uid}`)
  const catalog = useApiGet<PermissionCatalog>('/admin/roles/permissions', undefined, { staleTime: 60_000 })
  const data = role.data

  return (
    <>
      <PageHeader
        eyebrow="Admin roles"
        title={data ? data.name.charAt(0).toUpperCase() + data.name.slice(1) : 'Role'}
        description={
          data && (
            <span className="inline-flex flex-wrap items-center gap-2">
              <StatusPill tone={data.status ? 'success' : 'neutral'}>{data.status ? 'Active' : 'Disabled'}</StatusPill>
              {plural(data.permissions_count, 'permission')} · held by {plural(data.admins, 'administrator')}
            </span>
          )
        }
      />
      <QueryPanel query={role.data ? catalog : role} />
      {data && catalog.data && <RoleForm key={data.uid} catalog={catalog.data} role={data} />}
    </>
  )
}

function RoleForm({ catalog, role }: { catalog: PermissionCatalog; role?: RoleDetail }) {
  const can = useCan()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const editable = role ? role.can_manage && can('edit roles') : can('create roles')
  const save = useApiAction((body: Values) => (role ? ['patch', `/admin/roles/${role.uid}`, body] : ['post', '/admin/roles', body]), ['admin'])
  const form = useForm<Values>({
    defaultValues: role ? { name: role.name, status: role.status, permissions: role.permissions } : { name: '', status: true, permissions: [PORTAL_PERMISSION] },
  })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    if (values.permissions.length === 0) {
      form.setError('permissions', { message: 'Pick at least one permission.' })
      return
    }
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success(result.message)
        if (role) form.reset(values)
        else navigate('/admin/roles')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      {role && !role.can_manage && (
        <p className="rounded-xl border border-line bg-brand-soft px-4 py-3 text-body text-ink">
          This role has permissions you do not have, so you can look at it but not change it.
        </p>
      )}
      <FormSection title="Role" icon={ShieldCheck}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="name" label="Name" required maxLength={191} disabled={!editable} placeholder="e.g. Support desk" />
          <SwitchField
            control={form.control}
            name="status"
            label="Active"
            disabled={!editable}
            description="A disabled role gives its administrators none of its permissions."
          />
        </FormGrid>
      </FormSection>
      <PermissionGrid control={form.control} catalog={catalog} disabled={!editable} />
      {role && role.holders.length > 0 && (
        <FormSection title="Held by" icon={Users} description="Changes reach them the next time they sign in.">
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {role.holders.map((holder) => (
              <li key={holder.uid} className="rounded-lg border border-line px-3 py-2">
                <Link to={`/admin/administrators/${holder.uid}/show`} className="hover:underline">
                  <CellStack primary={holder.name} secondary={holder.email} />
                </Link>
              </li>
            ))}
          </ul>
        </FormSection>
      )}
      {editable && <FormActions cancelTo="/admin/roles" submitting={save.isPending} submitLabel={role ? 'Save changes' : 'Create role'} />}
    </form>
  )
}

function PermissionGrid({ control, catalog, disabled }: { control: Control<Values>; catalog: PermissionCatalog; disabled: boolean }) {
  const [search, setSearch] = useState('')
  const value = useWatch({ control, name: 'permissions' })
  const groups = filterPermissionGroups(catalog.groups, search)
  const grantable = new Set(catalog.grantable)
  const total = catalog.groups.reduce((sum, group) => sum + group.permissions.length, 0)
  const limited = grantable.size < total

  return (
    <FormSection
      title="Permissions"
      icon={Lock}
      description={`${value.length} of ${total} chosen.${limited ? ' Boxes you cannot tick are permissions you do not have yourself.' : ''}`}
    >
      <Controller
        control={control}
        name="permissions"
        render={({ field, fieldState }) => {
          const current: string[] = field.value
          return (
            <div className="grid gap-5">
              <div className="relative max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a permission or area" className="pl-9" aria-label="Find a permission" />
              </div>
              {fieldState.error && <p className="text-meta text-destructive">{fieldState.error.message}</p>}
              {groups.length === 0 && <p className="text-body text-ink-muted">No permission matches “{search}”.</p>}
              {groups.map((group) => {
                const values = group.permissions.map((item) => item.value).filter((item) => grantable.has(item))
                const all = values.length > 0 && values.every((item) => current.includes(item))
                return (
                  <fieldset key={group.category} className="grid gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <legend className="text-body font-semibold text-ink">{group.category}</legend>
                      {!disabled && values.length > 1 && (
                        <Button type="button" size="sm" variant="ghost" onClick={() => field.onChange(togglePermissions(current, values, !all))}>
                          {all ? 'Clear' : 'All'}
                        </Button>
                      )}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {group.permissions.map((item) => {
                        const locked = disabled || !grantable.has(item.value)
                        return (
                          <label
                            key={item.value}
                            title={item.value}
                            className="flex items-center gap-2.5 rounded-lg border border-line bg-card px-3 py-2 text-body text-ink transition has-[:disabled]:opacity-60 [&:not(:has(:disabled))]:cursor-pointer [&:not(:has(:disabled))]:hover:border-input"
                          >
                            <Checkbox
                              checked={current.includes(item.value)}
                              disabled={locked}
                              onCheckedChange={(on) => field.onChange(togglePermissions(current, [item.value], on === true))}
                            />
                            {item.label}
                          </label>
                        )
                      })}
                    </div>
                  </fieldset>
                )
              })}
            </div>
          )
        }}
      />
    </FormSection>
  )
}
