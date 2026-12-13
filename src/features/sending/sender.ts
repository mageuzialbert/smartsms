import type { SenderChoices } from './api'

/** Form values for the sender: an approved sender ID or one of the customer's numbers, or free text. */
export interface SenderValues {
  originator: '' | 'sender_id' | 'phone_number'
  sender_id: string
  phone_number: string
}

/** Starting values from a saved sender (a number when it is one of the customer's numbers). */
export function senderDefaults(choices: SenderChoices, saved: string | null): SenderValues {
  if (!choices.verification) return { originator: '', sender_id: saved ?? '', phone_number: '' }
  if (saved && choices.phone_numbers.includes(saved)) return { originator: 'phone_number', sender_id: '', phone_number: saved }
  return { originator: 'sender_id', sender_id: saved && choices.sender_ids.includes(saved) ? saved : '', phone_number: '' }
}

/** Only the sender fields the server expects. */
export function senderPayload(choices: SenderChoices, values: SenderValues): Record<string, string> {
  if (!choices.verification) return { sender_id: values.sender_id }
  return values.originator === 'phone_number'
    ? { originator: 'phone_number', phone_number: values.phone_number }
    : values.originator === 'sender_id'
      ? { originator: 'sender_id', sender_id: values.sender_id }
      : {}
}
