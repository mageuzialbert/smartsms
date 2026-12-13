import { ShoppingCart } from 'lucide-react'
import { Link } from 'react-router'
import type { ColumnDef } from '@tanstack/react-table'

import { DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { useListState } from '@/hooks/use-list-state'
import { useApiList } from '@/lib/resource'

import type { Billing } from './api'
import { PriceCell } from './billing-cells'

/**
 * A "for sale" list (numbers, keywords): what the administrator offers, with
 * a Buy button that opens the checkout (`/…/:uid/pay`).
 */
export function Catalogue<T extends Billing & { uid: string }>({
  title,
  path,
  payPath,
  noun,
  defaultSort,
  columns,
}: {
  title: string
  /** API list, e.g. /numbers/available. */
  path: string
  /** Checkout of one item, e.g. uid => `/numbers/${uid}/pay`. */
  payPath: (uid: string) => string
  noun: string
  defaultSort: string
  columns: ColumnDef<T>[]
}) {
  const list = useListState({ defaultSort, filterKeys: [] })
  const query = useApiList<T>(path, list.params)

  const all: ColumnDef<T>[] = [
    ...columns,
    { id: 'price', header: 'Price', enableSorting: true, cell: ({ row: { original } }) => <PriceCell item={original} /> },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      meta: { className: 'w-0', hideable: false },
      cell: ({ row: { original } }) => (
        <Button asChild size="sm">
          <Link to={payPath(original.uid)}>
            <ShoppingCart />
            Buy
          </Link>
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader eyebrow="Sending" title={title} />
      <DataTable
        columns={all}
        rows={query.data?.data}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        {...list.table}
        emptyTitle={list.filtered ? `No ${noun} matches your search.` : `No ${noun} is on sale right now.`}
        getRowId={(row) => row.uid}
        itemNoun={`${noun}s`}
        toolbar={<ListToolbar list={list} placeholder={`Search ${noun}s`} />}
      />
    </>
  )
}
