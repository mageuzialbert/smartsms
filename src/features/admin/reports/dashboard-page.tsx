import { useState } from 'react'
import { Link } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AnalysisSections, PeriodForm, type Period } from '@/features/reports/analysis-sections'
import { formatNumber } from '@/lib/format'
import { useApiGet } from '@/lib/resource'

import { percent, type ReportOptions, type ReportsDashboard } from './api'

const EVERYONE = '__all'

/** /admin/reports/dashboard (Blade: admin/Reports/dashboard): messages over a period for everyone or one customer. */
export function ReportsDashboardPage() {
  const [period, setPeriod] = useState<Period | null>(null)
  const [customer, setCustomer] = useState(EVERYONE)
  const [shownCustomer, setShownCustomer] = useState(EVERYONE)
  const options = useApiGet<ReportOptions>('/admin/reports/options', undefined, { staleTime: 60_000 })
  const params = { ...(period ?? {}), ...(shownCustomer !== EVERYONE ? { customer: shownCustomer } : {}) }
  const dashboard = useApiGet<ReportsDashboard>('/admin/reports/dashboard', Object.keys(params).length ? params : undefined)
  const data = dashboard.data
  const totalParts = data?.top_customers.reduce((sum, row) => sum + row.parts, 0) ?? 0
  const allParts = data?.totals.reduce((sum, row) => sum + row.parts, 0) ?? 0

  return (
    <>
      <PageHeader eyebrow="Reports" title="Reports dashboard" description="Messages, delivery and cost over a period, for everyone or one customer." />
      <PeriodForm
        shown={data}
        busy={dashboard.isFetching}
        onShow={(next) => {
          setPeriod(next)
          setShownCustomer(customer)
        }}
      >
        <div className="grid gap-1">
          <Label htmlFor="dashboard-customer" className="text-meta font-semibold text-ink-muted">
            Customer
          </Label>
          <Select value={customer} onValueChange={setCustomer}>
            <SelectTrigger id="dashboard-customer" className="h-9 w-56 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={EVERYONE}>All customers</SelectItem>
              {(options.data?.customers ?? []).map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </PeriodForm>
      {dashboard.isLoading && <PageSkeleton variant="dashboard" />}
      {dashboard.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
        </div>
      )}
      {data && (
        <AnalysisSections data={data}>
          {shownCustomer === EVERYONE && (
            <section className="glass-panel overflow-hidden rounded-xl">
              <h2 className="px-5 pt-5 text-title font-extrabold text-ink">Busiest customers</h2>
              <p className="px-5 text-meta text-ink-muted">By SMS parts in this period; together {percent(totalParts, allParts)}% of all parts.</p>
              <Table className="mt-3">
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">Customer</TableHead>
                    <TableHead className="text-right">Messages</TableHead>
                    <TableHead className="text-right">SMS parts</TableHead>
                    <TableHead className="text-right">Share</TableHead>
                    <TableHead className="pr-5 text-right">Cost (delivered)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.top_customers.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-ink-muted">
                        No message in this period.
                      </TableCell>
                    </TableRow>
                  )}
                  {data.top_customers.map((row, index) => (
                    <TableRow key={row.customer?.uid ?? index}>
                      <TableCell className="pl-5">
                        {row.customer ? (
                          <Link to={`/admin/customers/${row.customer.uid}/show`} className="font-semibold text-ink hover:underline">
                            {row.customer.name}
                          </Link>
                        ) : (
                          <span className="text-ink-muted">Deleted customer</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.messages)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(row.parts)}</TableCell>
                      <TableCell className="text-right text-ink-muted tabular-nums">{percent(row.parts, allParts)}%</TableCell>
                      <TableCell className="pr-5 text-right tabular-nums">{formatNumber(row.cost)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </section>
          )}
        </AnalysisSections>
      )}
    </>
  )
}
