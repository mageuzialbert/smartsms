/*
 * SMS length: GSM-7 messages fit 160 characters (153 per part when split),
 * anything else is sent as Unicode, 70 characters (67 per part). Characters
 * of the GSM extension table (€, [, ] …) take two places. No imports, so
 * node --test can load it (tests/sms.test.ts).
 */

const GSM_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
const GSM_EXTENDED = '^{}\\[~]|€\f'

export interface SmsCount {
  encoding: 'gsm' | 'unicode'
  /** Places used (extension characters count twice in GSM). */
  length: number
  parts: number
  /** Characters per part at this length. */
  perPart: number
  /** Places left in the current part. */
  remaining: number
}

export function countSms(text: string): SmsCount {
  let gsm = true
  let gsmLength = 0
  for (const char of text) {
    if (GSM_BASIC.includes(char)) gsmLength += 1
    else if (GSM_EXTENDED.includes(char)) gsmLength += 2
    else {
      gsm = false
      break
    }
  }
  const length = gsm ? gsmLength : [...text].length
  const single = gsm ? 160 : 70
  const multi = gsm ? 153 : 67
  const perPart = length <= single ? single : multi
  const parts = length === 0 ? 0 : length <= single ? 1 : Math.ceil(length / multi)
  const remaining = parts === 0 ? single : parts * perPart - length
  return { encoding: gsm ? 'gsm' : 'unicode', length, parts, perPart, remaining }
}
