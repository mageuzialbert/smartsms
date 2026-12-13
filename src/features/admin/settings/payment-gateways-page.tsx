import { Pencil } from 'lucide-react'
import { Link } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { RowActions, RowActionsItem } from '@/components/row-actions'
import { ErrorState, PageSkeleton } from '@/components/states'
import { StatusPill, SwitchLabel } from '@/components/status-pill'
import { CELL_MUTED } from '@/components/table-cells'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toastHandlers } from '@/lib/notify'
import { useCan } from '@/lib/permissions'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { PaymentGatewayRow } from './api'

/** /admin/payment-gateways (Blade: admin/settings/PaymentMethods): how customers pay for plans, top-ups and numbers. */
export function PaymentGatewaysPage() {
  const can = useCan()
  const canEdit = can('update payment_gateways')
  const query = useApiGet<PaymentGatewayRow[]>('/admin/payment-gateways')
  const status = useApiAction(({ uid, on }: { uid: string; on: boolean }) => ['post', `/admin/payment-gateways/${uid}/status`, { status: on }], ['admin'])
  const gateways = query.data

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Payment gateways"
        description={gateways ? `${gateways.filter((item) => item.status).length} of ${gateways.length} gateways are offered at checkout.` : 'How customers pay.'}
      />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {gateways && (
        <div className="glass-panel rounded-xl py-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Gateway</TableHead>
                <TableHead>Credentials</TableHead>
                <TableHead>At checkout</TableHead>
                <TableHead className="w-0">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {gateways.map((gateway) => (
                <TableRow key={gateway.uid}>
                  <TableCell className="pl-5">
                    <span className="flex items-center gap-2">
                      {canEdit ? (
                        <Link to={`/admin/payment-gateways/${gateway.uid}/show`} className="font-medium text-ink hover:underline">
                          {gateway.name}
                        </Link>
                      ) : (
                        <span className="font-medium text-ink">{gateway.name}</span>
                      )}
                      {gateway.is_default && (
                        <StatusPill size="sm" tone="brand">
                          Default
                        </StatusPill>
                      )}
                    </span>
                    <span className={`${CELL_MUTED} block`}>{gateway.type}</span>
                  </TableCell>
                  <TableCell>
                    <StatusPill size="sm" tone={gateway.configured ? 'success' : 'warning'}>
                      {gateway.configured ? 'Filled in' : 'Missing'}
                    </StatusPill>
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {canEdit && (
                        <Switch
                          checked={gateway.status}
                          disabled={status.isPending}
                          aria-label={`Offer ${gateway.name} at checkout`}
                          onCheckedChange={(on) => status.mutate({ uid: gateway.uid, on }, toastHandlers())}
                        />
                      )}
                      <SwitchLabel on={gateway.status}>{gateway.status ? 'On' : 'Off'}</SwitchLabel>
                    </span>
                  </TableCell>
                  <TableCell>
                    {canEdit && (
                      <RowActions label={`Actions for ${gateway.name}`}>
                        <RowActionsItem icon={Pencil} to={`/admin/payment-gateways/${gateway.uid}/show`}>
                          Edit
                        </RowActionsItem>
                      </RowActions>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  )
}
