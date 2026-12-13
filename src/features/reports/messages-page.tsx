import { PageHeader } from '@/components/page-header'

import { MessagesTable } from './messages-table'

const TITLES = { all: 'All messages', outgoing: 'Sent messages', incoming: 'Received messages' } as const

/** /reports/all, /reports/sent and /reports/received (Blade: customer/Reports all_messages, sent, received). */
export function MessagesPage({ direction }: { direction?: 'outgoing' | 'incoming' }) {
  return (
    <>
      <PageHeader eyebrow="Reports" title={TITLES[direction ?? 'all']} />
      <MessagesTable key={direction ?? 'all'} direction={direction} exportName={direction === 'incoming' ? 'received-messages' : direction === 'outgoing' ? 'sent-messages' : 'messages'} />
    </>
  )
}
