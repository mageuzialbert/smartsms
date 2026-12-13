import type { Control, FieldValues, Path } from 'react-hook-form'
import { useWatch } from 'react-hook-form'

import { FormGrid, SelectField, TextField } from '@/components/form/form-kit'

import type { SenderChoices } from './api'
import type { SenderValues } from './sender'

/**
 * The sender fields. With sender verification on, the customer picks one of
 * their active sender IDs or numbers; otherwise any sender ID can be typed.
 */
export function SenderFields<T extends FieldValues & SenderValues>({
  control,
  choices,
  required,
}: {
  control: Control<T>
  choices: SenderChoices
  required?: boolean
}) {
  const originator = useWatch({ control, name: 'originator' as Path<T> }) as SenderValues['originator']
  if (!choices.verification) {
    return (
      <TextField
        control={control}
        name={'sender_id' as Path<T>}
        label="Sender ID"
        required={required}
        placeholder="e.g. MYSHOP or 255712345678"
      />
    )
  }
  const kinds = [
    { value: 'sender_id', label: 'Sender ID' },
    { value: 'phone_number', label: 'Phone number' },
  ]
  return (
    <FormGrid columns={2}>
      <SelectField control={control} name={'originator' as Path<T>} label="Send from" required={required} options={kinds} />
      {originator === 'phone_number' ? (
        <SelectField
          control={control}
          name={'phone_number' as Path<T>}
          label="Phone number"
          required
          options={choices.phone_numbers.map((value) => ({ value, label: value }))}
          placeholder={choices.phone_numbers.length ? 'Choose a number' : 'You have no number'}
        />
      ) : (
        <SelectField
          control={control}
          name={'sender_id' as Path<T>}
          label="Sender ID"
          required={originator === 'sender_id'}
          options={choices.sender_ids.map((value) => ({ value, label: value }))}
          placeholder={choices.sender_ids.length ? 'Choose a sender ID' : 'You have no active sender ID'}
        />
      )}
    </FormGrid>
  )
}
