import { useEffect, useMemo } from 'react'
import { AudioLines, BatteryFull, ChevronLeft, ChevronRight, FileVideo, Mic, Phone, Plus, Signal, Wifi } from 'lucide-react'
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
  // SMS, OTP and MMS arrive in the phone's own Messages thread, which names them this way.
  const texting = channel === 'sms' || channel === 'otp' || channel === 'mms'
  const caption = voice ? 'Voice call' : texting ? `Text Message · ${channel === 'mms' ? 'MMS' : 'SMS'}` : info.label

  return (
    <aside aria-label="Preview" className="hidden gap-4 lg:sticky lg:top-20 lg:grid">
      <div className="glass-panel rounded-xl p-4">
        <p className="text-meta font-semibold tracking-wide text-ink-soft uppercase">Preview</p>
        {/* Sized by its height so the summary below stays in view on a short window; the width follows. */}
        <div className="relative mx-auto mt-3 aspect-[9/19.5] min-w-0 h-[clamp(26rem,calc(100dvh-27rem),33rem)]">
          <span aria-hidden className="absolute top-[17%] -left-[3px] h-[4.5%] w-[3px] rounded-l-sm bg-phone-bezel" />
          <span aria-hidden className="absolute top-[25%] -left-[3px] h-[8%] w-[3px] rounded-l-sm bg-phone-bezel" />
          <span aria-hidden className="absolute top-[35%] -left-[3px] h-[8%] w-[3px] rounded-l-sm bg-phone-bezel" />
          <span aria-hidden className="absolute top-[29%] -right-[3px] h-[13%] w-[3px] rounded-r-sm bg-phone-bezel" />
          <div className="h-full rounded-[2.5rem] bg-phone-bezel p-2 shadow-xl ring-1 ring-phone-edge ring-inset">
            <div className="relative flex h-full flex-col overflow-hidden rounded-[2rem] bg-phone-screen text-phone-ink">
              <span aria-hidden className="absolute top-2 left-1/2 h-[1.125rem] w-[24%] -translate-x-1/2 rounded-full bg-black" />
              <div aria-hidden className="flex items-center justify-between px-3.5 pt-2.5 text-[0.6875rem] leading-none font-semibold">
                <span>9:41</span>
                <span className="flex items-center gap-0.5">
                  <Signal className="size-3" />
                  <Wifi className="size-3" />
                  <BatteryFull className="size-4" />
                </span>
              </div>
              <div className="relative flex flex-col items-center gap-0.5 border-b border-phone-bubble px-8 pt-2.5 pb-1.5">
                <ChevronLeft aria-hidden className="absolute top-3.5 left-1.5 size-5 text-brand-600" />
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-phone-meta text-meta font-semibold text-phone-screen">
                  {voice ? <Phone className="size-4" aria-hidden /> : chosen ? sender.charAt(0).toUpperCase() : '?'}
                </span>
                <p className={cn('flex max-w-full items-center text-[0.6875rem]', !chosen && 'text-phone-meta')}>
                  <span className="truncate">{sender}</span>
                  <ChevronRight aria-hidden className="size-2.5 shrink-0 text-phone-meta" />
                </p>
              </div>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 py-2">
                <p className="mt-auto pb-1.5 text-center text-[0.625rem] leading-tight text-phone-meta">
                  {caption}
                  <br />
                  Today 9:41
                </p>
                {recording ? (
                  <Bubble>
                    <span className="flex items-center gap-2">
                      <AudioLines className="size-4 shrink-0 text-brand-600" aria-hidden />
                      <span className="truncate">{picture.name ?? 'Your recording plays here.'}</span>
                    </span>
                  </Bubble>
                ) : (
                  <Bubble>
                    {picture.url && <img src={picture.url} alt="" className="-mx-1.5 mt-0.5 mb-1.5 max-h-40 w-[calc(100%+0.75rem)] max-w-none rounded-xl object-cover" />}
                    {!picture.url && picture.name && (
                      <span className="mt-0.5 mb-1.5 flex items-center gap-2 rounded-lg bg-phone-screen px-2 py-1.5 text-meta text-phone-meta">
                        <FileVideo className="size-4 shrink-0" aria-hidden />
                        <span className="truncate">{picture.name}</span>
                      </span>
                    )}
                    {message.trim() === '' ? (
                      <span className="text-phone-meta">Your message appears here.</span>
                    ) : (
                      <span className="break-words whitespace-pre-wrap">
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
                {voice && (
                  <p className="px-1 pt-1 text-[0.625rem] text-phone-meta">
                    {recording ? 'Plays the recording' : `Read out · ${voiceName || 'language not chosen'}, ${gender} voice`}
                  </p>
                )}
              </div>
              <div aria-hidden className="flex items-center gap-1.5 px-2.5 pt-1.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-phone-bubble text-phone-meta">
                  <Plus className="size-3.5" />
                </span>
                <span className="flex min-w-0 flex-1 items-center justify-between rounded-full border border-phone-bubble px-2.5 py-1 text-[0.6875rem] text-phone-meta">
                  <span className="truncate">{texting ? 'Text Message' : 'Message'}</span>
                  <Mic className="size-3.5 shrink-0" />
                </span>
              </div>
              <span aria-hidden className="mx-auto mt-2 mb-1.5 h-1 w-1/3 shrink-0 rounded-full bg-phone-ink" />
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
  return <div className="max-w-[85%] self-start rounded-[1.125rem] rounded-bl-sm bg-phone-bubble px-3 py-1.5 text-[0.8125rem] leading-snug">{children}</div>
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
