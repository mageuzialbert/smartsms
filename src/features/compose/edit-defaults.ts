import type { CampaignDetail } from '../reports/api'

import type { ComposerValues } from './payload'

/** Splits an ISO time into `YYYY-MM-DD` and `HH:mm` as seen in `timeZone`. */
export function localParts(iso: string | null, timeZone: string): { date: string; time: string } | null {
  if (!iso) return null
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return null
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at)
  } catch {
    parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at)
  }
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '00'
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` }
}

/** Form values that start the composer from a saved campaign. */
export function campaignValues(campaign: CampaignDetail, verification: boolean, fallbackTimezone: string): Partial<ComposerValues> {
  const timezone = campaign.timezone || fallbackTimezone
  const schedule = localParts(campaign.schedule_time, timezone)
  const end = localParts(campaign.recurring_end, timezone)
  const byNumber = campaign.originator === 'phone_number'
  const values: Partial<ComposerValues> = {
    name: campaign.name,
    groups: campaign.groups,
    message: campaign.message ?? '',
    use_recording: campaign.channel === 'voice' && Boolean(campaign.media_url) && !campaign.message,
    dlt_template_id: campaign.dlt_template_id ?? '',
    timezone,
    schedule: campaign.status === 'scheduled' && schedule !== null,
    frequency_cycle: campaign.frequency_cycle || 'onetime',
    frequency_amount: String(campaign.frequency_amount ?? 1),
    frequency_unit: campaign.frequency_unit || 'month',
  }
  if (campaign.sending_server) values.sending_server = campaign.sending_server
  if (campaign.language) values.language = campaign.language
  if (campaign.gender) values.gender = campaign.gender
  if (schedule) Object.assign(values, { schedule_date: schedule.date, schedule_time: schedule.time })
  if (end) Object.assign(values, { recurring_date: end.date, recurring_time: end.time })
  if (!verification) {
    values.sender_id = campaign.senders[0] ?? ''
  } else if (byNumber) {
    Object.assign(values, { originator: 'phone_number', phone_numbers: campaign.senders, sender_ids: [] })
  } else {
    Object.assign(values, { originator: 'sender_id', sender_ids: campaign.senders })
  }
  return values
}
