import { CellStack } from '@/components/table-cells'

import type { ForSaleKeyword } from './api'
import { Catalogue } from './catalogue'

/** /keywords/buy: keywords on sale (Blade: customer/Keywords/buy). */
export function KeywordsBuyPage() {
  return (
    <Catalogue<ForSaleKeyword>
      title="Buy a keyword"
      path="/keywords/available"
      payPath={(uid) => `/keywords/${uid}/pay`}
      noun="keyword"
      defaultSort="keyword_name"
      columns={[
        {
          id: 'keyword_name',
          header: 'Keyword',
          enableSorting: true,
          cell: ({ row: { original } }) => <CellStack primary={original.keyword_name} secondary={original.title} />,
        },
      ]}
    />
  )
}
