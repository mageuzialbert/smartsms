import type { ColumnDef } from '@tanstack/react-table'

import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { CellStack } from '@/components/table-cells'
import { useListState } from '@/hooks/use-list-state'
import { useApiList } from '@/lib/resource'

import type { PricingRow } from './api'

const UNIT = new Intl.NumberFormat('en', { maximumFractionDigits: 4 })

/** /pricing: units each message costs, by country and channel (Blade: customer/Accounts/pricing). */
export function PricingPage() {
  const list = useListState({ defaultSort: 'country', filterKeys: [] })
  const query = useApiList<PricingRow>('/pricing', { page: list.params.page, search: list.params.search })

  const columns: ColumnDef<PricingRow>[] = [
    {
      id: 'country',
      header: 'Country',
      cell: ({ row: { original } }) => <CellStack primary={original.country} secondary={`+${original.country_code} · ${original.iso_code}`} />,
    },
    {
      id: 'prices',
      header: 'Units per message (send / receive)',
      cell: ({ row: { original } }) =>
        original.prices.length === 0 ? (
          <span className="text-meta text-ink-soft">No price set</span>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {original.prices.map((price) => (
              <li key={price.channel} className="rounded-md border border-line bg-card px-2 py-1 text-meta">
                <span className="font-semibold text-ink">{price.channel}</span>{' '}
                <span className="text-ink-muted tabular-nums">
                  {UNIT.format(price.send)} / {UNIT.format(price.receive)}
                </span>
              </li>
            ))}
          </ul>
        ),
    },
  ]

  return (
    <>
      <PageHeader eyebrow="Billing" title="Pricing" />
      <DataTable
        columns={columns}
        rows={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onPageChange={list.table.onPageChange}
        emptyTitle={list.filtered ? 'No country matches this search.' : 'Your plan has no country to send to yet.'}
        getRowId={(row) => row.uid}
        itemNoun="countries"
        toolbar={<ListToolbar list={list} placeholder="Search countries" filters={[]} />}
      />
    </>
  )
}
