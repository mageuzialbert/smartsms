import { useDeferredValue, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Ban, ImagePlus, MessagesSquare, Pin, PinOff, Plus, SendHorizontal, Trash2, X } from 'lucide-react'
import { Link, NavLink, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'

import { ConfirmButton } from '@/components/confirm-button'
import { SearchInput } from '@/components/filter-select'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton, SectionLoader } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatDateTime } from '@/lib/format'
import { errorMessage } from '@/lib/api'
import { toastHandlers } from '@/lib/notify'
import { toFormData, useApiAction, useApiGet, useApiList } from '@/lib/resource'
import { cn } from '@/lib/utils'

import { CHAT_FILTERS, CHAT_POLL_MS, chatTitle, type ChatFilter, type ChatList, type ChatMessage, type ChatRow, type ChatThread } from './api'

const LIST_SIZE = 100

/** /chat-box and /chat-box/:uid: conversations on the left, the open one on the right (Blade: customer/ChatBox/index). */
export function ChatBoxPage() {
  const { uid } = useParams()

  return (
    <>
      <PageHeader
        eyebrow="Messaging"
        title="Chat box"
        actions={
          <Button asChild>
            <Link to="/chat-box/new">
              <Plus />
              New conversation
            </Link>
          </Button>
        }
      />
      <div className="glass-panel grid h-[calc(100dvh-11rem)] min-h-[28rem] overflow-hidden rounded-xl lg:grid-cols-[20rem_1fr]">
        <ChatListPane className={cn(uid && 'hidden lg:flex')} />
        {uid ? <Thread key={uid} uid={uid} /> : <NoThread />}
      </div>
    </>
  )
}

function ChatListPane({ className }: { className?: string }) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ChatFilter>('all')
  const query = useDeferredValue(search.trim())
  const list = useApiList<ChatRow>('/chat-box', { search: query, filter, per_page: LIST_SIZE }, { refetchInterval: CHAT_POLL_MS })
  const meta = list.data?.meta as ChatList['meta'] | undefined

  return (
    <aside className={cn('flex min-h-0 flex-col border-line lg:border-r', className)} aria-label="Conversations">
      <div className="grid gap-2 border-b border-line p-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search numbers" className="sm:w-full" />
        <ToggleGroup type="single" variant="outline" size="sm" className="w-full" value={filter} onValueChange={(value) => value && setFilter(value as ChatFilter)} aria-label="Show">
          {CHAT_FILTERS.map((item) => (
            <ToggleGroupItem key={item.value} value={item.value} className="flex-1">
              {item.label}
              {item.value === 'unread' && meta?.unread ? <span className="tabular-nums">({meta.unread})</span> : null}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {list.isLoading && <SectionLoader className="py-12" />}
        {list.error && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
        {list.data && list.data.data.length === 0 && (
          <p className="px-4 py-10 text-center text-body text-ink-muted">{query || filter !== 'all' ? 'No conversation matches.' : 'No conversation yet.'}</p>
        )}
        <ul>
          {list.data?.data.map((chat) => (
            <li key={chat.uid}>
              <NavLink
                to={`/chat-box/${chat.uid}`}
                className={({ isActive }) =>
                  cn(
                    'flex gap-3 border-b border-line-soft px-4 py-3 transition-colors hover:bg-raised focus-visible:bg-raised focus-visible:outline-none',
                    isActive && 'bg-brand-soft/60 hover:bg-brand-soft/60',
                  )
                }
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    {chat.pinned && <Pin className="size-3 shrink-0 text-ink-soft" aria-label="Pinned" />}
                    <span className={cn('truncate text-body text-ink', chat.unread ? 'font-bold' : 'font-semibold')}>{chatTitle(chat)}</span>
                  </span>
                  <span className="block truncate text-meta text-ink-muted">
                    {chat.last_from_me && 'You: '}
                    {chat.last_message ?? 'No message'}
                  </span>
                </span>
                <span className="grid shrink-0 justify-items-end gap-1">
                  <span className="text-meta text-ink-soft">{shortTime(chat.updated_at)}</span>
                  {chat.unread > 0 && (
                    <span className="min-w-5 rounded-full bg-primary px-1.5 text-center text-meta font-bold text-primary-foreground tabular-nums" aria-label={`${chat.unread} unread`}>
                      {chat.unread}
                    </span>
                  )}
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
        {meta && meta.total > LIST_SIZE && (
          <p className="px-4 py-3 text-center text-meta text-ink-muted">Showing the latest {LIST_SIZE} of {meta.total}. Search to find others.</p>
        )}
      </div>
    </aside>
  )
}

function NoThread() {
  return (
    <div className="hidden flex-col items-center justify-center gap-2 p-8 text-center lg:flex">
      <MessagesSquare className="size-8 text-ink-soft" />
      <p className="text-body text-ink-muted">Pick a conversation to read and reply.</p>
    </div>
  )
}

function Thread({ uid }: { uid: string }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const thread = useApiGet<ChatThread>(`/chat-box/${uid}`, undefined, { refetchInterval: CHAT_POLL_MS })
  const pin = useApiAction(() => ['post', `/chat-box/${uid}/pin`], ['chat-box'])
  const block = useApiAction(() => ['post', `/chat-box/${uid}/block`], ['chat-box', 'blacklists'])
  const remove = useApiAction(() => ['delete', `/chat-box/${uid}`], ['chat-box'])
  const opened = thread.data !== undefined

  // Opening a conversation clears its unread count on the server; refresh the list once.
  useEffect(() => {
    if (opened) void queryClient.invalidateQueries({ queryKey: ['chat-box', 'list'] })
  }, [opened, queryClient])

  if (thread.isLoading) return <PageSkeleton />
  if (thread.error || !thread.data) return <ErrorState error={thread.error} onRetry={() => thread.refetch()} />
  const chat = thread.data

  return (
    <section className="flex min-h-0 flex-col" aria-label={`Conversation with ${chatTitle(chat)}`}>
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <Button asChild variant="ghost" size="icon" className="lg:hidden">
          <Link to="/chat-box" aria-label="Back to conversations">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="mr-auto min-w-0">
          <h2 className="truncate text-title font-semibold text-ink">{chatTitle(chat)}</h2>
          <p className="truncate text-meta text-ink-muted">
            {chat.name && `+${chat.to} · `}from +{chat.from}
          </p>
        </div>
        <Button size="sm" variant="outline" disabled={pin.isPending} onClick={() => pin.mutate(undefined, toastHandlers())}>
          {chat.pinned ? <PinOff /> : <Pin />}
          {chat.pinned ? 'Unpin' : 'Pin'}
        </Button>
        <ConfirmButton
          title="Block this number?"
          description={`+${chat.to} is added to your blacklist and unsubscribed from your contact groups.`}
          pending={block.isPending}
          confirmLabel="Block"
          onConfirm={(close) => block.mutate(undefined, toastHandlers(close))}
        >
          <Ban />
          Block
        </ConfirmButton>
        <ConfirmButton
          title="Delete this conversation?"
          description="All its messages are deleted. This cannot be undone."
          pending={remove.isPending}
          onConfirm={(close) =>
            remove.mutate(
              undefined,
              toastHandlers(() => {
                close()
                navigate('/chat-box')
              }),
            )
          }
        >
          <Trash2 />
          Delete
        </ConfirmButton>
      </header>
      <Messages messages={chat.messages} />
      <ReplyBox uid={uid} />
    </section>
  )
}

function Messages({ messages }: { messages: ChatMessage[] }) {
  const end = useRef<HTMLDivElement>(null)
  const last = messages.at(-1)?.id
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [last])

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-raised/40 px-4 py-4" role="log" aria-live="polite">
      {messages.length === 0 && <p className="py-10 text-center text-body text-ink-muted">No message yet.</p>}
      <ol className="grid gap-2">
        {messages.map((message) => {
          const mine = message.direction === 'outgoing'
          return (
            <li key={message.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[80%] rounded-2xl px-3.5 py-2 text-body shadow-xs',
                  mine ? 'rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md border border-line bg-card text-ink',
                )}
              >
                {message.media_url && <Media url={message.media_url} />}
                {message.message && <p className="break-words whitespace-pre-wrap">{message.message}</p>}
                <p className={cn('mt-1 text-right text-[0.6875rem]', mine ? 'text-primary-foreground/75' : 'text-ink-soft')}>
                  <span className="sr-only">{mine ? 'Sent' : 'Received'} </span>
                  {formatDateTime(message.created_at)}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
      <div ref={end} />
    </div>
  )
}

function Media({ url }: { url: string }) {
  if (/\.(png|jpe?g|gif|webp|bmp)(\?|$)/i.test(url)) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="mb-1 block">
        <img src={url} alt="Picture sent in the conversation" className="max-h-60 rounded-lg" />
      </a>
    )
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="mb-1 block underline">
      Open attachment
    </a>
  )
}

function ReplyBox({ uid }: { uid: string }) {
  const [message, setMessage] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const reply = useApiAction((body: FormData) => ['post', `/chat-box/${uid}/reply`, body], ['chat-box'])

  const send = (event?: FormEvent) => {
    event?.preventDefault()
    if (!message.trim() || reply.isPending) return
    reply.mutate(toFormData({ message, media: file }), {
      onSuccess: (result) => {
        toast.success(result.message)
        setMessage('')
        setFile(null)
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) send()
  }

  return (
    <form onSubmit={send} className="grid gap-2 border-t border-line p-3">
      {file && (
        <p className="flex items-center gap-2 text-meta text-ink-muted">
          <ImagePlus className="size-3.5" />
          <span className="truncate">{file.name}</span>
          <Button type="button" variant="ghost" size="icon" className="size-6" onClick={() => setFile(null)} aria-label="Remove attachment">
            <X />
          </Button>
        </p>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInput}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null)
            event.target.value = ''
          }}
        />
        <Button type="button" variant="outline" size="icon" onClick={() => fileInput.current?.click()} aria-label="Attach a picture or video">
          <ImagePlus />
        </Button>
        <Textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder="Write a reply. Enter sends, Shift+Enter adds a line."
          aria-label="Reply"
          className="max-h-40 min-h-9 flex-1 resize-none bg-card"
        />
        <Button type="submit" size="icon" disabled={!message.trim() || reply.isPending} aria-label="Send">
          <SendHorizontal />
        </Button>
      </div>
    </form>
  )
}

/** Time today, else the date. */
function shortTime(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  const today = new Date()
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
