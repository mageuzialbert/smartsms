import { useState } from 'react'
import { Loader2, Plug, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { EmptyState, ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { formatDate } from '@/lib/format'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { PluginRow } from './api'

/** /admin/plugins (Blade: admin/Plugins/index): installed plugins: turn on or off, uninstall. */
export function PluginsPage() {
  const can = useCan()
  const query = useApiGet<PluginRow[]>('/admin/plugins')
  const status = useApiAction(({ uid, active }: { uid: string; active: boolean }) => ['post', `/admin/plugins/${uid}/status`, { active }], ['admin'])
  const [removing, setRemoving] = useState<PluginRow | null>(null)
  const plugins = query.data

  return (
    <>
      <PageHeader
        eyebrow="Plugins"
        title="Plugins"
        description="Extra features added to the platform."
        actions={
          can('install plugins') && (
            <Button asChild>
              <Link to="/admin/install-plugin">
                <Plus />
                Install a plugin
              </Link>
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
      {plugins && plugins.length === 0 && (
        <div className="glass-panel rounded-xl">
          <EmptyState title="No plugin is installed." />
        </div>
      )}
      {plugins && plugins.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {plugins.map((plugin) => (
            <section key={plugin.uid} className="glass-panel grid gap-3 rounded-xl p-5">
              <header className="flex items-start gap-3">
                <span className="grid size-10 place-items-center rounded-lg bg-brand-50 text-brand-700">
                  <Plug className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-body font-semibold text-ink">{plugin.title}</h2>
                  <p className="text-meta text-ink-muted">
                    Version {plugin.version || '–'}
                    {plugin.installed && ` · installed ${formatDate(plugin.installed)}`}
                  </p>
                </div>
                <StatusPill size="sm" tone={plugin.active ? 'success' : 'neutral'}>
                  {plugin.active ? 'On' : 'Off'}
                </StatusPill>
              </header>
              {plugin.description && <p className="text-body text-ink-muted">{plugin.description}</p>}
              {(can('update plugins') || can('delete plugins')) && (
                <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                  {can('update plugins') ? (
                    <label className="flex items-center gap-2.5 text-body text-ink">
                      <Switch
                        checked={plugin.active}
                        disabled={status.isPending}
                        onCheckedChange={(active) => status.mutate({ uid: plugin.uid, active }, toastHandlers())}
                      />
                      Turned on
                    </label>
                  ) : (
                    <span />
                  )}
                  {can('delete plugins') && (
                    <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => setRemoving(plugin)}>
                      <Trash2 />
                      Uninstall
                    </Button>
                  )}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
      <Dialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent className="sm:max-w-md">{removing && <UninstallForm plugin={removing} onDone={() => setRemoving(null)} />}</DialogContent>
      </Dialog>
    </>
  )
}

function UninstallForm({ plugin, onDone }: { plugin: PluginRow; onDone: () => void }) {
  const [removeData, setRemoveData] = useState(false)
  const uninstall = useApiAction(() => ['delete', `/admin/plugins/${plugin.uid}${removeData ? '?remove_data=1' : ''}`], ['admin'])

  return (
    <>
      <DialogHeader>
        <DialogTitle>Uninstall {plugin.title}?</DialogTitle>
        <DialogDescription>Its code is removed and its pages disappear. Install it again to get it back.</DialogDescription>
      </DialogHeader>
      <label className="flex items-start gap-2.5 rounded-lg border border-line px-3 py-2.5 text-body text-ink">
        <Checkbox checked={removeData} onCheckedChange={(on) => setRemoveData(on === true)} className="mt-0.5" />
        <span>
          Also delete its records
          <span className="block text-meta text-ink-muted">Everything the plugin stored is emptied. This cannot be undone.</span>
        </span>
      </label>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" variant="destructive" disabled={uninstall.isPending} onClick={() => uninstall.mutate(undefined, toastHandlers(onDone))}>
          {uninstall.isPending && <Loader2 className="animate-spin" />}
          Uninstall
        </Button>
      </DialogFooter>
    </>
  )
}
