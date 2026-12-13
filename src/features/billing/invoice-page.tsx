import { Printer } from 'lucide-react'
import { useParams } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { brand } from '@/config/brand'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import { useApiGet } from '@/lib/resource'

import { INVOICE_STATUS, INVOICE_TYPE, type InvoiceDetail } from './api'

/** /invoices/:uid: one invoice, ready to print (Blade: customer/Accounts/invoice and print). */
export function InvoicePage() {
  const { uid } = useParams()
  const invoice = useApiGet<InvoiceDetail>(`/invoices/${uid}`)

  return (
    <>
      <PageHeader
        eyebrow="Invoices"
        title={invoice.data ? `Invoice #${invoice.data.number}` : 'Invoice'}
        actions={
          invoice.data && (
            <Button onClick={() => window.print()}>
              <Printer />
              Print
            </Button>
          )
        }
      />
      {invoice.isLoading && <PageSkeleton />}
      {invoice.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={invoice.error} onRetry={() => invoice.refetch()} />
        </div>
      )}
      {invoice.data && <InvoiceSheet invoice={invoice.data} />}
    </>
  )
}

/** Which word the document shows for each status, and the colour class it takes. */
const DOC_STATUS: Record<string, { label: string; className: string }> = {
  paid: { label: 'Paid', className: 'pi-status-paid' },
  pending: { label: 'Due', className: 'pi-status-due' },
  unpaid: { label: 'Due', className: 'pi-status-due' },
  cancelled: { label: 'Cancelled', className: 'pi-status-cancelled' },
}

/** The business name as the Professional layout sets it: first word bold, the rest light ("iPAB SMS"). */
function BrandName({ name }: { name: string }) {
  const [first, rest] = name.trim().split(/\s+(.*)/s)
  const size = name.length > 26 ? 20 : name.length > 18 ? 24 : 28
  return (
    <p className="pi-brand" style={{ fontSize: size }}>
      {first}
      {rest && <span className="pi-brand-light"> {rest}</span>}
    </p>
  )
}

/**
 * One invoice as a printable document, in iPAB's house "Professional" invoice look
 * (styles: .pro-invoice in index.css), in this app's blue.
 */
export function InvoiceSheet({ invoice }: { invoice: InvoiceDetail }) {
  const { recipient } = invoice
  const status = DOC_STATUS[invoice.status] ?? { label: invoice.status, className: 'pi-status-cancelled' }
  const watermark = (INVOICE_STATUS[invoice.status]?.label ?? invoice.status).toUpperCase()
  const watermarkSize = Math.max(24, Math.min(130, Math.floor(900 / (Math.max(1, watermark.length) * 0.7))))
  const place = [recipient.city, recipient.state, recipient.postcode].filter(Boolean).join(', ')
  const due = invoice.status === 'pending' || invoice.status === 'unpaid'
  // An offline claim keeps "what|uid" as its reference until it is approved: not a payment reference.
  const reference = invoice.transaction_id && !invoice.transaction_id.includes('|') ? invoice.transaction_id : null
  const itemName = INVOICE_TYPE[invoice.type] ?? invoice.type

  return (
    <article className="print-area pro-invoice rounded-xl border border-line shadow-sm">
      <div className="pi-watermark" aria-hidden="true">
        <span style={{ fontSize: watermarkSize }}>{watermark}</span>
      </div>

      <div className="pi-content">
        <header className="pi-head">
          <div className="pi-side-empty" />
          <div className="pi-center">
            <img src={brand.logo} alt="" className="pi-logo" />
            <BrandName name={invoice.issuer.name} />
            {invoice.issuer.address && <p className="pi-brand-info">{invoice.issuer.address}</p>}
          </div>
          <div className="pi-docbox">
            <p className="pi-doc-title">Invoice</p>
            <p className={`pi-status ${status.className}`}>{status.label}</p>
            <p className="pi-doc-no">
              <span className="pi-doc-prefix">Invoice No. </span>#{invoice.number}
            </p>
          </div>
        </header>

        <div className="pi-rule" />

        <section className="pi-details">
          <div>
            <p className="pi-eyebrow">Customer</p>
            <div className="pi-customer">
              <p className="pi-customer-name">{recipient.name}</p>
              {recipient.email && <p>{recipient.email}</p>}
              {recipient.address && <p>{recipient.address}</p>}
              {place && <p>{place}</p>}
              {recipient.country && <p>{recipient.country}</p>}
            </div>
          </div>
          <div className="pi-meta">
            <p className="pi-meta-line">
              Date: <span className="pi-v">{formatDate(invoice.created_at)}</span>
            </p>
            {invoice.paid_by && (
              <p className="pi-meta-line">
                {due ? 'Pay by' : 'Paid by'}: <span className="pi-v">{invoice.paid_by}</span>
              </p>
            )}
            {reference && (
              <p className="pi-meta-line">
                Reference: <span className="pi-v">{reference}</span>
              </p>
            )}
          </div>
        </section>

        <table className="pi-lines">
          <thead>
            <tr>
              <th className="pi-sn">S/N</th>
              <th>Item</th>
              <th className="pi-r">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="pi-sn">1</td>
              <td>
                <p className="pi-item-name">{itemName}</p>
                {invoice.description && invoice.description !== itemName && <p className="pi-item-meta">{invoice.description}</p>}
              </td>
              <td className="pi-r pi-amount">{invoice.subtotal_label}</td>
            </tr>
          </tbody>
        </table>

        <section className="pi-summary">
          {invoice.pay_to ? (
            <div>
              <p className="pi-eyebrow">Pay to</p>
              <p className="pi-note-text">{invoice.pay_to}</p>
            </div>
          ) : (
            <div />
          )}
          <table className="pi-totals">
            <tbody>
              <tr>
                <td>Subtotal:</td>
                <td className="pi-r">{invoice.subtotal_label}</td>
              </tr>
              <tr>
                <td>Tax{invoice.tax_rate > 0 && ` (${invoice.tax_rate}%)`}:</td>
                <td className="pi-r">{invoice.tax_label}</td>
              </tr>
              <tr className="pi-total">
                <td>Total:</td>
                <td className="pi-r">{invoice.total_label}</td>
              </tr>
              {due && (
                <tr className="pi-due">
                  <td>Total due:</td>
                  <td className="pi-r">{invoice.total_label}</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <footer className="pi-footer">
          <p className="pi-thanks">Thank you for your business</p>
        </footer>
      </div>
    </article>
  )
}
