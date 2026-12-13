import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { useReplaceSession } from '@/features/auth/session'
import { api, errorMessage } from '@/lib/api'

/** "Log in as": the session becomes the customer's, and the app opens their dashboard (the banner leads back). */
export function useLoginAs() {
  const replaceSession = useReplaceSession()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: async (uid: string) => (await api.post<{ message: string }>(`/admin/customers/${uid}/impersonate`)).data,
    onSuccess: async (result) => {
      await replaceSession()
      toast.success(result.message)
      navigate('/', { replace: true })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
}
