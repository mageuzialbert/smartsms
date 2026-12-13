import { useState } from 'react'

import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { useApiGet } from '@/lib/resource'

import { AnalysisSections, PeriodForm, type Period } from './analysis-sections'
import type { Analysis } from './api'

/** /reports/analyze: messages over a period, per day and per type (Blade: customer/Reports/analyze). */
export function AnalyzePage() {
  const [range, setRange] = useState<Period | null>(null)
  const analysis = useApiGet<Analysis>('/reports/analyze', range ?? undefined)
  const data = analysis.data

  return (
    <>
      <PageHeader eyebrow="Reports" title="Analyze" />
      <PeriodForm shown={data} busy={analysis.isFetching} onShow={setRange} />
      {analysis.isLoading && <PageSkeleton variant="dashboard" />}
      {analysis.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={analysis.error} onRetry={() => analysis.refetch()} />
        </div>
      )}
      {data && <AnalysisSections data={data} />}
    </>
  )
}
