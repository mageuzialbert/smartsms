/** Shapes of /api/v1/developers (DeveloperController). */

export interface DeveloperChannel {
  /** Form field, e.g. "sending_server" (SMS) or "voice_sending_server". */
  key: string
  label: string
  selected: number | null
  options: { value: number; label: string }[]
}

export interface DeveloperSettings {
  has_subscription: boolean
  token: string | null
  endpoints: { oauth: string; http: string }
  channels: DeveloperChannel[]
}

export type DocsKind = 'api' | 'http'

export interface DocsSection {
  id: string
  title: string
  /** Server-rendered HTML from the docs templates. */
  html: string
}

export interface Docs {
  intro: string
  sections: DocsSection[]
}

/** The token with its middle hidden, e.g. "14|gij0…c2ca7", for showing on screen. */
export function maskToken(token: string | null): string {
  if (!token) return ''
  if (token.length <= 12) return '•'.repeat(token.length)
  return `${token.slice(0, 7)}${'•'.repeat(12)}${token.slice(-5)}`
}

/** Form values for the sending-server choice: field => id as a string ('' for none). */
export function channelValues(channels: readonly DeveloperChannel[]): Record<string, string> {
  return Object.fromEntries(channels.map((channel) => [channel.key, channel.selected === null ? '' : String(channel.selected)]))
}
