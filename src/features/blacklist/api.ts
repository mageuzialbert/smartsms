import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { compact, type Delimiter } from '@/features/contacts/api'
import { api } from '@/lib/api'
import type { Paginated } from '@/types/api'

/** The customer's blacklist: /api/v1/blacklists (API/V1/Customer/BlacklistController.php). */

export interface BlacklistRow {
  uid: string
  number: string
  reason: string | null
  created_at: string | null
}

export interface BlacklistParams {
  page: number
  search: string
  sort: string
}

const key = ['blacklists'] as const

export function useBlacklist(params: BlacklistParams) {
  return useQuery({
    queryKey: [...key, params],
    queryFn: async () => (await api.get<Paginated<BlacklistRow>>('/blacklists', { params: compact(params) })).data,
    placeholderData: keepPreviousData,
  })
}

/** Blacklisting a number unsubscribes it in every group, so group counts change too. */
function useInvalidate() {
  const queryClient = useQueryClient()
  return () => Promise.all([queryClient.invalidateQueries({ queryKey: key }), queryClient.invalidateQueries({ queryKey: ['contact-groups'] })])
}

export function useAddToBlacklist() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: { numbers: string; delimiter: Delimiter; reason: string | null }) =>
      (await api.post<{ count: number; message: string }>('/blacklists', input)).data,
    onSuccess: invalidate,
  })
}

export function useRemoveFromBlacklist() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (uid: string) => (await api.delete<{ message: string }>(`/blacklists/${uid}`)).data,
    onSuccess: invalidate,
  })
}

export function useBlacklistBatch() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (ids: string[]) =>
      (await api.post<{ message: string; count: number }>('/blacklists/batch', { action: 'destroy', ids })).data,
    onSuccess: invalidate,
  })
}
