import { useState } from 'react'
import { Construction, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { ConfirmButton } from '@/components/confirm-button'
import { FormAlert, FormSection, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { formatNumber } from '@/lib/format'
import { useApiAction, useApiGet } from '@/lib/resource'

import { CopyBox, Note } from './shared'

interface Maintenance {
  is_down: boolean
  secret: string | null
  app_url: string
  subscribers: number
}

/** /admin/maintenance-mode (Blade: admin/settings/AllSettings/maintenance-mode). */
export function MaintenancePage() {
  const query = useApiGet<Maintenance>('/admin/maintenance-mode')
  const data = query.data

  return (
    <>
      <PageHeader eyebrow="Settings" title="Maintenance mode" description="Takes the whole platform offline for customers while you work on it." />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {data && (data.is_down ? <TurnOff data={data} /> : <TurnOn />)}
    </>
  )
}

function TurnOn() {
  const [formError, setFormError] = useState<string | null>(null)
  const [bypass, setBypass] = useState<string | null>(null)
  const form = useForm({ defaultValues: { secret: '' } })
  const turnOn = useApiAction((secret: string) => ['post', '/admin/maintenance-mode', { status: 'on', secret }], ['admin'])

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    turnOn.mutate(values.secret.trim(), {
      onSuccess: (result) => {
        toast.success(result.message)
        setBypass((result.data as { bypass_url?: string } | undefined)?.bypass_url ?? null)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="The platform is online" icon={Construction} action={<StatusPill tone="success">Online</StatusPill>}>
        <div className="grid gap-4">
          <p className="text-body text-ink">
            Everyone, you included, then sees a maintenance page. Open the secret link once to get back in; it keeps you in until maintenance ends.
          </p>
          <TextField
            control={form.control}
            name="secret"
            label="Secret"
            required
            maxLength={64}
            placeholder="e.g. back-in-2026"
            description="At least 6 letters, numbers, dashes or underscores. Keep it to yourself."
          />
          {bypass && <CopyBox value={bypass} />}
          <div className="flex justify-end">
            <Button type="submit" variant="destructive" disabled={turnOn.isPending}>
              {turnOn.isPending && <Loader2 className="animate-spin" />}
              Take the platform offline
            </Button>
          </div>
        </div>
      </FormSection>
    </form>
  )
}

function TurnOff({ data }: { data: Maintenance }) {
  const turnOff = useApiAction(() => ['post', '/admin/maintenance-mode', { status: 'off' }], ['admin'])
  return (
    <FormSection title="The platform is offline" icon={Construction} action={<StatusPill tone="warning">Maintenance</StatusPill>}>
      <div className="grid gap-4">
        {data.secret && (
          <div className="grid gap-2">
            <span className="text-body font-semibold text-ink">Your way in</span>
            <CopyBox value={`${data.app_url}/${data.secret}`} />
          </div>
        )}
        <Note>
          {data.subscribers > 0
            ? `${formatNumber(data.subscribers)} people asked to be told when the platform is back. They get an email when you turn maintenance off.`
            : 'Nobody has asked to be told when the platform is back.'}
        </Note>
        <div className="flex justify-end">
          <ConfirmButton
            size="default"
            destructive={false}
            title="Bring the platform back online?"
            description="Customers can sign in and send again straight away."
            confirmLabel="Go online"
            pending={turnOff.isPending}
            onConfirm={(close) =>
              turnOff.mutate(undefined, {
                onSuccess: (result) => (toast.success(result.message), close()),
                onError: (error) => toast.error(errorMessage(error)),
              })
            }
          >
            Go online
          </ConfirmButton>
        </div>
      </div>
    </FormSection>
  )
}
