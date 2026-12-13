import { useState } from 'react'
import { KeyRound, ShieldCheck, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { AvatarUpload } from '@/components/avatar-upload'
import { ComboboxField, FormActions, FormAlert, FormGrid, FormSection, SelectField, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { SearchCheckListField } from '@/components/form/search-check-list'
import { PageHeader } from '@/components/page-header'
import { StatusPill } from '@/components/status-pill'
import { formatDateTime } from '@/lib/format'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet } from '@/lib/resource'
import { TIMEZONES } from '@/lib/timezones'

import { QueryPanel } from '../sending/shared'
import type { AdministratorDetail, AdministratorOptions } from './api'

interface Values {
  first_name: string
  last_name: string
  email: string
  password: string
  password_confirmation: string
  status: boolean
  roles: string[]
  locale: string
  timezone: string
}

/** /admin/administrators/create (Blade: admin/Administrator/create). */
export function AdministratorCreatePage() {
  const options = useApiGet<AdministratorOptions>('/admin/administrators/options', undefined, { staleTime: 60_000 })
  return (
    <>
      <PageHeader eyebrow="Administrators" title="New administrator" description="They sign in to the admin portal with this email and password." />
      <QueryPanel query={options} />
      {options.data && <AdministratorForm options={options.data} />}
    </>
  )
}

/** /admin/administrators/:uid/show (Blade: admin/Administrator/show). */
export function AdministratorEditPage() {
  const { uid = '' } = useParams()
  const item = useApiGet<AdministratorDetail>(`/admin/administrators/${uid}`)
  const options = useApiGet<AdministratorOptions>('/admin/administrators/options', undefined, { staleTime: 60_000 })
  const data = item.data

  return (
    <>
      <PageHeader
        eyebrow="Administrators"
        title={data?.name ?? 'Administrator'}
        description={
          data && (
            <span className="inline-flex flex-wrap items-center gap-2">
              <StatusPill tone={data.status ? 'success' : 'neutral'}>{data.status ? 'Active' : 'Disabled'}</StatusPill>
              {data.email} · {data.last_access_at ? `last signed in ${formatDateTime(data.last_access_at)}` : 'never signed in'}
            </span>
          )
        }
      />
      <QueryPanel query={item.data ? options : item} />
      {data && options.data && <AdministratorForm key={data.uid} options={options.data} admin={data} />}
    </>
  )
}

function AdministratorForm({ options, admin }: { options: AdministratorOptions; admin?: AdministratorDetail }) {
  const can = useCan()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const editable = admin ? admin.can_manage && can('edit administrator') : can('create administrator')
  const save = useApiAction((body: Partial<Values>) => (admin ? ['patch', `/admin/administrators/${admin.uid}`, body] : ['post', '/admin/administrators', body]), ['admin'])
  const form = useForm<Values>({
    defaultValues: {
      first_name: admin?.first_name ?? '',
      last_name: admin?.last_name ?? '',
      email: admin?.email ?? '',
      password: '',
      password_confirmation: '',
      status: admin?.status ?? true,
      roles: admin?.roles.map((role) => role.uid) ?? [],
      locale: admin?.locale || options.languages[0]?.value || 'en',
      timezone: admin?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    },
  })
  // Roles the admin holds stay visible even when they are not ones you could hand out.
  const roleOptions = [...options.roles, ...(admin?.roles ?? []).filter((role) => !options.roles.some((option) => option.value === role.uid)).map((role) => ({ value: role.uid, label: role.name }))]

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    if (values.roles.length === 0) {
      form.setError('roles', { message: 'Give them at least one role.' })
      return
    }
    const body: Partial<Values> = { ...values }
    if (admin && !values.password) {
      delete body.password
      delete body.password_confirmation
    }
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.message)
        if (admin) form.reset({ ...values, password: '', password_confirmation: '' })
        else navigate('/admin/administrators')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-4xl gap-4">
      <FormAlert message={formError} />
      {admin && !admin.can_manage && (
        <p className="rounded-xl border border-line bg-brand-soft px-4 py-3 text-body text-ink">
          {admin.is_me ? (
            <>
              This is you. Change your details on <Link to="/account" className="font-medium underline">your account page</Link>.
            </>
          ) : (
            'This administrator has permissions you do not have, so you can look at their account but not change it.'
          )}
        </p>
      )}
      {admin && <AvatarUpload name={admin.name} imageUrl={admin.image_url} path={`/admin/administrators/${admin.uid}/avatar`} disabled={!editable} />}
      <FormSection title="Account" icon={UserRound}>
        <FormGrid columns={2}>
          <TextField control={form.control} name="first_name" label="First name" required maxLength={191} disabled={!editable} autoComplete="off" />
          <TextField control={form.control} name="last_name" label="Last name" maxLength={191} disabled={!editable} autoComplete="off" />
          <TextField control={form.control} name="email" label="Email" type="email" required maxLength={191} disabled={!editable} autoComplete="off" />
          <SwitchField control={form.control} name="status" label="Can sign in" disabled={!editable} />
          <SelectField control={form.control} name="locale" label="Language" required options={options.languages} disabled={!editable} />
          <ComboboxField control={form.control} name="timezone" label="Time zone" required options={TIMEZONES} clearable={false} disabled={!editable} />
        </FormGrid>
      </FormSection>
      <FormSection
        title="Roles"
        icon={ShieldCheck}
        description="They get the permissions of all their active roles at their next sign-in. You can only give roles whose permissions you have yourself."
      >
        {editable ? (
          <SearchCheckListField control={form.control} name="roles" label="Roles" required options={roleOptions} placeholder="Search roles" noun="roles" />
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {admin?.roles.map((role) => (
              <StatusPill key={role.uid} tone={role.status ? 'info' : 'neutral'}>
                {role.name}
              </StatusPill>
            ))}
          </div>
        )}
      </FormSection>
      {editable && (
        <FormSection title={admin ? 'New password' : 'Password'} icon={KeyRound} description={admin ? 'Leave empty to keep their password.' : 'Share it with them safely; they can change it on their account page.'}>
          <FormGrid columns={2}>
            <TextField control={form.control} name="password" label="Password" type="password" required={!admin} autoComplete="new-password" />
            <TextField control={form.control} name="password_confirmation" label="Repeat password" type="password" required={!admin} autoComplete="new-password" />
          </FormGrid>
        </FormSection>
      )}
      {editable && <FormActions cancelTo="/admin/administrators" submitting={save.isPending} submitLabel={admin ? 'Save changes' : 'Add administrator'} />}
    </form>
  )
}
