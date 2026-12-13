import type { PageMeta } from '@/types/api'

export interface ChatRow {
  uid: string
  /** The customer's number the conversation uses. */
  from: string
  /** The other person's number. */
  to: string
  name: string | null
  unread: number
  pinned: boolean
  last_message: string | null
  last_from_me: boolean | null
  updated_at: string | null
}

export interface ChatMessage {
  id: number
  message: string | null
  media_url: string | null
  direction: 'incoming' | 'outgoing' | null
  created_at: string | null
}

export interface ChatThread extends ChatRow {
  messages: ChatMessage[]
}

export interface ChatList {
  data: ChatRow[]
  meta: PageMeta & { unread: number }
}

export interface ChatOptions {
  has_subscription: boolean
  phone_numbers: string[]
  countries: { id: string; label: string; code: string }[]
  templates: { id: string; name: string; message: string }[]
  sending_servers: { id: string; name: string }[]
}

export const CHAT_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'pinned', label: 'Pinned' },
] as const

export type ChatFilter = (typeof CHAT_FILTERS)[number]['value']

/** How often open chat screens look for new messages (Blade used Pusher). */
export const CHAT_POLL_MS = 15_000

/** The name to show for a conversation. */
export function chatTitle(chat: Pick<ChatRow, 'name' | 'to'>): string {
  return chat.name || `+${chat.to}`
}
