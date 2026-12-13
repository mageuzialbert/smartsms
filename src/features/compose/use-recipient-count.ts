import { useWatch } from 'react-hook-form'

import { countNumbers } from '@/features/contacts/helpers'

import type { PreviewProps } from './preview'

/** How many people the message goes to, from whichever recipients field the mode uses. */
export function useRecipientCount({ mode, form, options, upload }: Pick<PreviewProps, 'mode' | 'form' | 'options' | 'upload'>): number {
  const [recipients, delimiter, groups] = useWatch({ control: form.control, name: ['recipients', 'delimiter', 'groups'] })
  if (mode === 'quick') return countNumbers(recipients, delimiter)
  if (mode === 'campaign') return options.groups.filter((group) => groups.includes(group.id)).reduce((sum, group) => sum + group.subscribers, 0)
  return upload?.total ?? 0
}
