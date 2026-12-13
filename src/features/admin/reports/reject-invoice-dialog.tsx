import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { errorMessage } from '@/lib/api'
import { toastHandlers } from '@/lib/notify'
import { useApiAction } from '@/lib/resource'

export interface RejectableInvoice {
  uid: string
  number: number
  customer: { name: string } | null
}

/**
 * Rejects an offline payment that never arrived (POST /admin/invoices/{uid}/reject). Nothing is
 * delivered; the invoice stays in the customer's billing history, marked cancelled.
 */
export function RejectInvoiceDialog({ invoice, onClose }: { invoice: RejectableInvoice | null; onClose: () => void }) {
  const reject = useApiAction((input: { uid: string; reason: string }) => ['post', `/admin/invoices/${input.uid}/reject`, { reason: input.reason }], ['admin'])
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setReason('')
    setError(null)
    onClose()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!invoice) return
    reject.mutate({ uid: invoice.uid, reason: reason.trim() }, { ...toastHandlers(close), onError: (failure) => setError(errorMessage(failure)) })
  }

  return (
    <Dialog open={invoice !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Reject the payment for invoice #{invoice?.number}?</DialogTitle>
            <DialogDescription>
              Use this when the money never arrived. {invoice?.customer?.name ?? 'The customer'} gets nothing, and the invoice stays in their billing history marked cancelled.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="reject-invoice-reason" className="text-body font-semibold text-ink">
              Reason <span className="font-normal text-ink-muted">(optional)</span>
            </Label>
            <Textarea
              id="reject-invoice-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="The payment was not received"
              aria-invalid={!!error}
            />
            <p className="text-meta text-ink-muted">Kept in the plan’s history for top-ups and plans.</p>
            {error && <p className="text-meta font-medium text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={close}>
              Back
            </Button>
            <Button type="submit" variant="destructive" disabled={reject.isPending}>
              {reject.isPending && <Loader2 className="animate-spin" />}
              Reject payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
