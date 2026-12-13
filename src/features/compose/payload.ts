import type { Delimiter } from '@/features/contacts/api'
import { senderPayload } from '@/features/sending/sender'

import { CHANNELS, type Channel, type ComposerOptions, type Mode, type UploadedList } from './api'

export interface ComposerValues {
  recipients: string
  delimiter: Delimiter
  country_code: string
  name: string
  groups: string[]
  originator: '' | 'sender_id' | 'phone_number'
  sender_id: string
  phone_number: string
  sender_ids: string[]
  phone_numbers: string[]
  template: string
  message: string
  dlt_template_id: string
  sending_server: string
  use_recording: boolean
  language: string
  gender: string
  media: File | null
  schedule: boolean
  schedule_date: string
  schedule_time: string
  timezone: string
  frequency_cycle: string
  frequency_amount: string
  frequency_unit: string
  recurring_date: string
  recurring_time: string
  send_copy: boolean
  create_template: boolean
  phone_column: string
}

/** The fields the server expects for this channel and mode. */
export function buildPayload({
  channel,
  mode,
  options,
  values,
  upload,
}: {
  channel: Channel
  mode: Mode
  options: ComposerOptions
  values: ComposerValues
  upload: UploadedList | null
}): Record<string, unknown> {
  const recording = channel === 'voice' && values.use_recording
  const body: Record<string, unknown> = {
    message: recording ? undefined : values.message,
    sending_server: values.sending_server || undefined,
    dlt_template_id: options.needs_dlt ? values.dlt_template_id : undefined,
  }
  if (channel === 'voice') {
    if (recording && mode !== 'file') Object.assign(body, { use_recording: true, media: values.media ?? undefined })
    else Object.assign(body, { language: values.language, gender: values.gender })
  }
  if (CHANNELS[channel].media) body.media = values.media ?? undefined
  if (channel === 'whatsapp' && values.language) body.language = values.language

  if (mode === 'quick') {
    return { ...body, recipients: values.recipients, delimiter: values.delimiter, country_code: values.country_code || undefined, ...senderPayload(options.sender, values) }
  }

  body.name = values.name
  if (!options.sender.verification) {
    if (values.sender_id.trim()) Object.assign(body, { originator: 'sender_id', sender_ids: [values.sender_id.trim()] })
  } else if (values.originator === 'phone_number') {
    Object.assign(body, { originator: 'phone_number', phone_numbers: values.phone_numbers })
  } else {
    Object.assign(body, { originator: 'sender_id', sender_ids: values.sender_ids })
  }
  if (values.schedule) {
    Object.assign(body, { schedule: true, schedule_date: values.schedule_date, schedule_time: values.schedule_time, timezone: values.timezone })
  }

  if (mode === 'campaign') {
    Object.assign(body, { groups: values.groups, send_copy: values.send_copy, create_template: values.create_template })
    if (values.schedule) {
      body.frequency_cycle = values.frequency_cycle
      if (values.frequency_cycle === 'custom') Object.assign(body, { frequency_amount: values.frequency_amount, frequency_unit: values.frequency_unit })
      if (values.frequency_cycle !== 'onetime') Object.assign(body, { recurring_date: values.recurring_date, recurring_time: values.recurring_time })
    }
  } else if (upload) {
    Object.assign(body, { phone_column: values.phone_column, columns: upload.columns })
  }
  return body
}
