import { useState } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'

import { applyServerErrors } from '@/components/form/form-utils'
import { useApiAction, type ActionResult } from '@/lib/resource'

/**
 * Saves one settings form: toasts the message, puts server errors on the fields (or returns the
 * form-level one) and resets the form to what was saved, minus the typed secrets.
 */
export function useSettingsSave<T extends FieldValues, B = T>(
  method: 'post' | 'put',
  path: string,
  form: UseFormReturn<T>,
  after?: (values: T) => T,
  onSaved?: () => void,
) {
  const [formError, setFormError] = useState<string | null>(null)
  const action = useApiAction((body: B) => [method, path, body], ['admin'])

  const save = (body: B, values: T) => {
    setFormError(null)
    action.mutate(body, {
      onSuccess: (result: ActionResult) => {
        toast.success(result.message)
        form.reset(after ? after(values) : values)
        onSaved?.()
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  }

  return { save, pending: action.isPending, formError }
}
