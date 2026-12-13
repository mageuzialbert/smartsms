import { useState } from 'react'
import { ArrowLeft, Copy, Upload, UserPlus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { RowActions, RowActionsItem } from '@/components/row-actions'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUrlFilters } from '@/hooks/use-url-filters'
import { errorMessage } from '@/lib/api'
import { formatNumber, plural } from '@/lib/format'
import { useCan } from '@/lib/permissions'

import { useDeleteGroup, useGroup, type GroupDetail } from './api'
import { CopyGroupDialog } from './dialogs'
import { GroupContactsTab } from './group-contacts-tab'
import { GroupFieldsTab } from './group-fields-tab'
import { GroupImportsTab } from './group-imports-tab'
import { GroupKeywordsTab } from './group-keywords-tab'
import { GroupMessagesTab, GroupSettingsTab } from './group-settings-tab'

const TAB =
  'h-10 flex-none px-0 text-body font-medium text-ink-muted hover:text-ink data-[state=active]:font-semibold data-[state=active]:text-ink after:bottom-[-1px]'

/** /contacts/:uid/show: one group, its contacts and its settings in tabs (Blade: customer/Contacts/show). */
export function GroupPage() {
  const { uid = '' } = useParams()
  const group = useGroup(uid)

  if (group.isLoading) return <PageSkeleton />
  if (group.error || !group.data) {
    return (
      <div className="glass-panel rounded-xl">
        <ErrorState error={group.error} onRetry={() => group.refetch()} />
      </div>
    )
  }
  return <GroupView group={group.data} />
}

function GroupView({ group }: { group: GroupDetail }) {
  const can = useCan()
  const navigate = useNavigate()
  const filters = useUrlFilters()
  const remove = useDeleteGroup()
  const [copying, setCopying] = useState(false)

  const canUpdate = can('update_contact_group')
  const tabs = [
    can('view_contact') && { value: 'contacts', label: 'Contacts', count: group.total },
    canUpdate && { value: 'settings', label: 'Settings' },
    canUpdate && { value: 'messages', label: 'Messages' },
    canUpdate && { value: 'fields', label: 'Fields', count: group.fields.length },
    canUpdate && { value: 'keywords', label: 'Keywords', count: group.keywords.opt_in.length + group.keywords.opt_out.length },
    { value: 'imports', label: 'Import history' },
  ].filter((tab): tab is { value: string; label: string; count?: number } => Boolean(tab))
  const requested = filters.get('tab')
  const tab = tabs.some((item) => item.value === requested) ? requested! : tabs[0]!.value

  return (
    <>
      <div className="mb-4">
        <Link to="/contacts" className="mb-2 inline-flex items-center gap-1 text-meta font-medium text-ink-muted hover:text-ink">
          <ArrowLeft className="size-3.5" />
          All groups
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">{group.name}</h1>
              <StatusPill tone={group.status ? 'success' : 'neutral'}>{group.status ? 'Active' : 'Inactive'}</StatusPill>
            </div>
            <p className="mt-1 text-body text-ink-muted">
              {plural(group.total, 'contact')} · <span className="text-success">{formatNumber(group.subscribed)} subscribed</span> ·{' '}
              {formatNumber(group.unsubscribed)} unsubscribed
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {can('create_contact') && (
              <>
                <Button asChild variant="outline">
                  <Link to={`/contacts/${group.uid}/import`}>
                    <Upload />
                    Import
                  </Link>
                </Button>
                <Button asChild>
                  <Link to={`/contacts/${group.uid}/create`}>
                    <UserPlus />
                    Add contact
                  </Link>
                </Button>
              </>
            )}
            <RowActions
              variant="header"
              label={`More for ${group.name}`}
              deleteAction={
                can('delete_contact_group')
                  ? {
                      label: 'Delete group',
                      title: `Delete ${group.name}?`,
                      description: `Its ${plural(group.total, 'contact')}, fields and keywords are deleted too. This cannot be undone.`,
                      pending: remove.isPending,
                      onConfirm: (close) =>
                        remove.mutate(group.uid, {
                          onSuccess: (result) => {
                            toast.success(result.message)
                            close()
                            navigate('/contacts')
                          },
                          onError: (error) => toast.error(errorMessage(error)),
                        }),
                    }
                  : undefined
              }
            >
              {can('create_contact_group') && (
                <RowActionsItem icon={Copy} onSelect={() => setCopying(true)}>
                  Copy group
                </RowActionsItem>
              )}
            </RowActions>
          </div>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(value) => filters.set({ tab: value, search: null, status: null, sort: null })} className="gap-4">
        <div className="-mx-1 overflow-x-auto px-1">
          <TabsList variant="line" className="h-10 w-full justify-start gap-5 rounded-none border-b border-line p-0">
            {tabs.map((item) => (
              <TabsTrigger key={item.value} value={item.value} className={TAB}>
                {item.label}
                {item.count !== undefined && <span className="text-caption font-semibold text-ink-soft tabular-nums">{formatNumber(item.count)}</span>}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="contacts">
          <GroupContactsTab group={group} />
        </TabsContent>
        <TabsContent value="settings">
          <GroupSettingsTab group={group} />
        </TabsContent>
        <TabsContent value="messages">
          <GroupMessagesTab group={group} />
        </TabsContent>
        <TabsContent value="fields">
          <GroupFieldsTab group={group} />
        </TabsContent>
        <TabsContent value="keywords">
          <GroupKeywordsTab group={group} />
        </TabsContent>
        <TabsContent value="imports">
          <GroupImportsTab group={group} />
        </TabsContent>
      </Tabs>

      <CopyGroupDialog group={group} open={copying} onOpenChange={setCopying} />
    </>
  )
}
