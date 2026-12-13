import { useState } from 'react'
import { BadgeCheck, Printer, Trash2, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'

import { ConfirmButton } from '@/components/confirm-button'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { InvoiceSheet } from '@/features/billing/invoice-page'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { AdminInvoiceDetail } from './api'
import { RejectInvoiceDialog } from './reject-invoice-dialog'

/** /admin/invoices/:uid/view (Blade: admin/Invoices/view and print). */
export function AdminInvoicePage() {
  const { uid = '' } = useParams()
  const navigate = useNavigate()
  const invoice = useApiGet<AdminInvoiceDetail>(`/admin/invoices/${uid}`)
  const approve = useApiAction(() => ['post', `/admin/invoices/${uid}/approve`], ['admin'])
  const remove = useApiAction(() => ['delete', `/admin/invoices/${uid}`], ['admin'])
  const [rejecting, setRejecting] = useState(false)
  const data = invoice.data

  return (
    <>
      <PageHeader
        eyebrow="Invoices"
        title={data ? `Invoice #${data.number}` : 'Invoice'}
        description={
          data?.customer && (
            <>
              For{' '}
              <Link to={`/admin/customers/${data.customer.uid}/show`} className="font-semibold text-brand-700 hover:underline">
                {data.customer.name}
              </Link>
            </>
          )
        }
        actions={
          data && (
            <div className="flex flex-wrap gap-2">
              {data.can_approve && (
                <ConfirmButton
                  size="default"
                  destructive={false}
                  title={`Approve the payment for invoice #${data.number}?`}
                  description="Confirm the money has arrived. The customer then gets what they bought, and the invoice is marked paid."
                  confirmLabel="Approve payment"
                  pending={approve.isPending}
                  onConfirm={(close) => approve.mutate(undefined, toastHandlers(close))}
                >
                  <BadgeCheck />
                  Approve payment
                </ConfirmButton>
              )}
              {data.can_approve && (
                <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setRejecting(true)}>
                  <X />
                  Reject payment
                </Button>
              )}
              <ConfirmButton
                size="default"
                title={`Delete invoice #${data.number}?`}
                description="It disappears from the customer’s billing history too. What it paid for is not affected."
                pending={remove.isPending}
                onConfirm={(close) => remove.mutate(undefined, toastHandlers(() => (close(), navigate('/admin/invoices'))))}
              >
                <Trash2 />
                Delete
              </ConfirmButton>
              <Button onClick={() => window.print()}>
                <Printer />
                Print
              </Button>
            </div>
          )
        }
      />
      {invoice.isLoading && <PageSkeleton />}
      {invoice.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={invoice.error} onRetry={() => invoice.refetch()} />
        </div>
      )}
      {data && <InvoiceSheet invoice={data} />}
      <RejectInvoiceDialog invoice={rejecting && data ? data : null} onClose={() => setRejecting(false)} />
    </>
  )
}
