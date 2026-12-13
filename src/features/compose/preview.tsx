import { useEffect, useMemo } from 'react'
import { AudioLines, FileVideo, Phone } from 'lucide-react'
import { useWatch, type UseFormReturn } from 'react-hook-form'

import { formatNumber, plural } from '@/lib/format'
import { countSms } from '@/lib/sms'
import { cn } from '@/lib/utils'
import { tagLabel } from '@/features/sending/tags'

import { CHANNELS, splitTags, type Channel, type ComposerOptions, type Mode, type UploadedList } from './api'
import type { ComposerValues } from './payload'
import { useRecipientCount } from './use-recipient-count'

export type PreviewProps = {
  channel: Channel
  mode: Mode
  form: UseFormReturn<ComposerValues>
  options: ComposerOptions
  upload: UploadedList | null
  savedMedia: string | null
}

/** The sender the phone shows: the chosen sender ID or number (the first, with "+2" when a campaign rotates several). */
function useSenderName(form: UseFormReturn<ComposerValues>, mode: Mode): string {
  const [originator, senderId, phoneNumber, senderIds, phoneNumbers] = useWatch({
    control: form.control,
    name: ['originator', 'sender_id', 'phone_number', 'sender_ids', 'phone_numbers'],
  })
  // Campaigns with checked sender IDs pick from lists; without the check, sender_id is free text.
  if (mode !== 'quick' && originator !== '') {
    const list = originator === 'phone_number' ? phoneNumbers : senderIds
    if (list.length === 0) return 'No sender chosen'
    return list.length > 1 ? `${list[0]} +${list.length - 1}` : list[0]!
  }
  return (originator === 'phone_number' ? phoneNumber : senderId) || 'No sender chosen'
}

/** A picture chosen in the form, or the campaign's saved one, as a URL the preview can show. */
function useMediaUrl(media: File | null, saved: string | null): { url: string | null; video: boolean; name: string | null } {
  const objectUrl = useMemo(() => (media?.type.startsWith('image/') ? URL.createObjectURL(media) : null), [media])
  useEffect(() => () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
  }, [objectUrl])
  if (media) return { url: objectUrl, video: media.type.startsWith('video/'), name: media.name }
  if (saved) return { url: /\.(png|jpe?g|gif|webp)(\?|$)/i.test(saved) ? saved : null, video: /\.(mp4|mov)(\?|$)/i.test(saved), name: saved.split('/').pop() ?? null }
  return { url: null, video: false, name: null }
}

/**
 * Beside the composer: the message as it will look on a phone, and what
 * sending it adds up to. Follows the form as it is filled in.
 */
export function ComposerPreview({ channel, mode, form, options, upload, savedMedia }: PreviewProps) {
  const info = CHANNELS[channel]
  const [message, media, useRecording, language, gender] = useWatch({
    control: form.control,
    name: ['message', 'media', 'use_recording', 'language', 'gender'],
  })
  const sender = useSenderName(form, mode)
  const chosen = sender !== 'No sender chosen'
  const count = useRecipientCount({ mode, form, options, upload })
  const sms = info.counter ? countSms(message) : null
  const pieces = useMemo(() => splitTags(message), [message])
  const picture = useMediaUrl(media instanceof File ? media : null, savedMedia)
  const voice = channel === 'voice'
  const recording = voice && useRecording
  const voiceName = options.voice_languages.find((item) => item.value === language)?.label ?? language
  const totalParts = sms ? sms.parts * count : null

  return (
    <aside aria-label="Preview" className="hidden gap-4 lg:sticky lg:top-20 lg:grid">
      <div className="glass-panel rounded-xl p-4">
        <p className="text-meta font-semibold tracking-wide text-ink-soft uppercase">Preview</p>
        <div className="mx-auto mt-3 w-full max-w-72 rounded-[2rem] border border-line bg-canvas p-2.5 shadow-sm">
          <div className="overflow-hidden rounded-[1.5rem] border border-line bg-card">
            <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-100 text-meta font-bold text-brand-700">
                {voice ? <Phone className="size-4" aria-hidden /> : chosen ? sender.charAt(0).toUpperCase() : '?'}
              </span>
              <div className="min-w-0">
                <p className={cn('truncate text-body font-semibold', chosen ? 'text-ink' : 'text-ink-soft')}>{sender}</p>
                <p className="text-meta text-ink-soft">{voice ? 'Voice call' : info.label}</p>
              </div>
            </div>
            <div className="flex min-h-64 flex-col justify-end gap-1 bg-canvas/60 p-3">
              {recording ? (
                <Bubble>
                  <span className="flex items-center gap-2 text-ink">
                    <AudioLines className="size-4 shrink-0 text-brand-600" aria-hidden />
                    <span className="truncate">{picture.name ?? 'Your recording plays here.'}</span>
                  </span>
                </Bubble>
              ) : (
                <Bubble>
                  {picture.url && <img src={picture.url} alt="" className="-mx-1 -mt-0.5 mb-2 max-h-40 w-[calc(100%+0.5rem)] rounded-lg object-cover" />}
                  {!picture.url && picture.name && (
                    <span className="mb-2 flex items-center gap-2 rounded-lg bg-canvas px-2 py-1.5 text-meta text-ink-muted">
                      <FileVideo className="size-4 shrink-0" aria-hidden />
                      <span className="truncate">{picture.name}</span>
                    </span>
                  )}
                  {message.trim() === '' ? (
                    <span className="text-ink-soft">Your message appears here.</span>
                  ) : (
                    <span className="break-words whitespace-pre-wrap text-ink">
                      {pieces.map((piece, index) =>
                        'tag' in piece ? (
                          <span key={index} className="mx-px rounded bg-brand-100 px-1 font-medium text-brand-800">
                            {tagLabel(piece.tag)}
                          </span>
                        ) : (
                          <span key={index}>{piece.text}</span>
                        ),
                      )}
                    </span>
                  )}
                </Bubble>
              )}
              <p className="px-1 text-[0.6875rem] text-ink-soft">
                {voice ? (recording ? 'Plays the recording' : `Read out · ${voiceName || 'language not chosen'}, ${gender} voice`) : 'Now'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-xl p-4">
        <p className="text-meta font-semibold tracking-wide text-ink-soft uppercase">Summary</p>
        <dl className="mt-2 grid gap-2 text-body">
          <Row label="Recipients" value={formatNumber(count)} />
          {sms && (
            <>
              <Row
                label="Characters"
                value={`${formatNumber(sms.length)}${sms.encoding === 'unicode' ? ' · Unicode' : ''}`}
                hint={sms.length > 0 ? `${formatNumber(sms.remaining)} left in this part` : undefined}
              />
              <Row label="Parts per message" value={formatNumber(sms.parts)} />
              <Row label="Parts in all" value={totalParts === null ? '—' : formatNumber(totalParts)} strong />
            </>
          )}
          {options.balance !== null && (
            <Row
              label="Your balance"
              value={plural(options.balance, 'unit')}
              warn={totalParts !== null && totalParts > options.balance}
              hint={totalParts !== null && totalParts > options.balance ? 'May not be enough for every part.' : undefined}
            />
          )}
        </dl>
        {sms?.encoding === 'unicode' && (
          <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-meta text-ink-muted">
            An emoji or special letter makes this a Unicode message: one part holds 70 characters instead of 160, and 67 instead of 153 when it is split.
          </p>
        )}
      </div>
    </aside>
  )
}

function Bubble({ children }: { children: React.ReactNode }) {
  return <div className="max-w-[88%] rounded-2xl rounded-bl-md border border-line bg-card px-3 py-2 text-body shadow-xs">{children}</div>
}

function Row({ label, value, hint, strong, warn }: { label: string; value: string; hint?: string; strong?: boolean; warn?: boolean }) {
  return (
    <div className="grid gap-0.5">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-ink-muted">{label}</dt>
        <dd className={cn('text-right tabular-nums text-ink', strong && 'font-semibold', warn && 'text-destructive')}>{value}</dd>
      </div>
      {hint && <p className={cn('text-meta', warn ? 'text-destructive' : 'text-ink-soft')}>{hint}</p>}
    </div>
  )
}
