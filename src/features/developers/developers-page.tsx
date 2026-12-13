import { useState } from 'react'
import { BookOpen, Copy, Eye, EyeOff, KeyRound, RefreshCw, Server } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { FormAlert, FormGrid, FormSection, SelectField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet } from '@/lib/resource'

import { channelValues, maskToken, type DeveloperSettings } from './api'

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${what} copied`)
  } catch {
    toast.error(`Could not copy the ${what.toLowerCase()}`)
  }
}

/** /developers: API token, endpoints and the sending server API messages use (Blade: customer/Developers/settings). */
export function DevelopersPage() {
  const settings = useApiGet<DeveloperSettings>('/developers')

  return (
    <>
      <PageHeader
        eyebrow="Setup"
        title="Developers"
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/developers/docs">
                <BookOpen />
                API docs
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/developers/http-docs">
                <BookOpen />
                HTTP docs
              </Link>
            </Button>
          </>
        }
      />
      {settings.isLoading && <PageSkeleton />}
      {settings.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
        </div>
      )}
      {settings.data && (
        <div className="grid gap-4">
          {!settings.data.has_subscription && (
            <Alert className="rounded-xl">
              <AlertDescription>
                You need an active plan to send through the API.{' '}
                <Link to="/subscriptions" className="font-semibold underline">
                  See plans
                </Link>
              </AlertDescription>
            </Alert>
          )}
          <TokenSection settings={settings.data} />
          {settings.data.channels.length > 0 && <SendingServers settings={settings.data} />}
        </div>
      )}
    </>
  )
}

function CopyRow({ label, value, shown, onToggle }: { label: string; value: string; shown?: string; onToggle?: () => void }) {
  return (
    <div className="grid gap-1.5">
      <p className="text-body font-semibold text-ink">{label}</p>
      <div className="flex min-w-0 items-center gap-2 rounded-lg border border-line bg-card py-1 pr-1 pl-3">
        <code className="min-w-0 flex-1 truncate font-mono text-body text-ink">{shown ?? value}</code>
        {onToggle && (
          <Button type="button" size="icon" variant="ghost" onClick={onToggle} aria-label={shown === value ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}>
            {shown === value ? <EyeOff /> : <Eye />}
          </Button>
        )}
        <Button type="button" size="icon" variant="ghost" onClick={() => copy(value, label)} aria-label={`Copy ${label.toLowerCase()}`}>
          <Copy />
        </Button>
      </div>
    </div>
  )
}

function TokenSection({ settings }: { settings: DeveloperSettings }) {
  const [visible, setVisible] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const regenerate = useApiAction<void, { token: string }>(() => ['post', '/developers/token'], ['developers'])
  const token = settings.token

  return (
    <FormSection
      title="API access"
      icon={KeyRound}
      description="Send the token as a Bearer token with each request. Keep it secret: anyone with it can send messages from your account."
      action={
        <ConfirmDeleteDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Make a new token?"
          description="The current token stops working at once. Update every app that uses it."
          confirmLabel="Make new token"
          pending={regenerate.isPending}
          onConfirm={(close) =>
            regenerate.mutate(
              undefined,
              toastHandlers(() => {
                setVisible(true)
                close()
              }),
            )
          }
          trigger={
            <Button size="sm" variant="outline">
              <RefreshCw />
              {token ? 'New token' : 'Make token'}
            </Button>
          }
        />
      }
    >
      <div className="grid gap-4">
        {token ? (
          <CopyRow label="API token" value={token} shown={visible ? token : maskToken(token)} onToggle={() => setVisible(!visible)} />
        ) : (
          <p className="text-body text-ink-muted">You have no token yet.</p>
        )}
        <FormGrid columns={2}>
          <CopyRow label="API endpoint (token)" value={settings.endpoints.oauth} />
          <CopyRow label="HTTP endpoint" value={settings.endpoints.http} />
        </FormGrid>
      </div>
    </FormSection>
  )
}

function SendingServers({ settings }: { settings: DeveloperSettings }) {
  const [formError, setFormError] = useState<string | null>(null)
  const save = useApiAction((body: Record<string, string>) => ['put', '/developers/sending-servers', body], ['developers'])
  const form = useForm<Record<string, string>>({ defaultValues: channelValues(settings.channels) })

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    const body = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''))
    save.mutate(body, {
      onSuccess: (result) => {
        toast.success(result.message)
        form.reset(values)
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  return (
    <form onSubmit={submit} noValidate>
      <FormSection title="Sending servers for API messages" icon={Server} description="Messages sent through the API go out through these servers.">
        <FormAlert message={formError} />
        <FormGrid columns={3}>
          {settings.channels.map((channel) => (
            <SelectField
              key={channel.key}
              control={form.control}
              name={channel.key}
              label={channel.label}
              options={channel.options.map((option) => ({ value: String(option.value), label: option.label }))}
            />
          ))}
        </FormGrid>
        <div className="mt-6 flex justify-end">
          <Button type="submit" disabled={save.isPending || !form.formState.isDirty}>
            Save
          </Button>
        </div>
      </FormSection>
    </form>
  )
}
