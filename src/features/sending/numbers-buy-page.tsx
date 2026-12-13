import { CELL_PRIMARY } from '@/components/table-cells'

import type { ForSaleNumber } from './api'
import { Capabilities } from './billing-cells'
import { Catalogue } from './catalogue'

/** /numbers/buy: numbers on sale (Blade: customer/Numbers/buy). */
export function NumbersBuyPage() {
  return (
    <Catalogue<ForSaleNumber>
      title="Buy a number"
      path="/numbers/available"
      payPath={(uid) => `/numbers/${uid}/pay`}
      noun="number"
      defaultSort="number"
      columns={[
        { id: 'number', header: 'Number', enableSorting: true, cell: ({ row: { original } }) => <span className={`${CELL_PRIMARY} tabular-nums`}>{original.number}</span> },
        { id: 'capabilities', header: 'Use for', cell: ({ row: { original } }) => <Capabilities list={original.capabilities} /> },
      ]}
    />
  )
}
