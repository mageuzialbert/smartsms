import { toast } from 'sonner'

import { errorMessage } from '@/lib/api'

/** onSuccess/onError for a mutation: a toast with the server's message, then `after`. */
export function toastHandlers<R extends { message: string; skipped?: number }>(after?: (result: R) => void) {
  return {
    onSuccess: (result: R) => {
      toast.success(result.skipped ? `${result.message} (${result.skipped} skipped)` : result.message)
      after?.(result)
    },
    onError: (error: unknown) => {
      toast.error(errorMessage(error))
    },
  }
}
