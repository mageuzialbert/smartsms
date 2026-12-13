import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/lib/api'
import type { Paginated } from '@/types/api'

/*
 * Generic hooks for the /api/v1 resources. Query keys start with the
 * resource's first path segment ("/sender-ids/plans" → "sender-ids"), so a
 * change to a resource refreshes every list and record of it.
 */

/** Drops empty values so they are not sent as "?search=". */
export function compactParams(params: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== null && value !== undefined && value !== ''))
}

export function resourceRoot(path: string): string {
  return path.replace(/^\//, '').split(/[/?]/)[0] ?? path
}

/** A paginated list: { data, meta }. */
export function useApiList<T>(path: string, params: object, options: { enabled?: boolean; refetchInterval?: number | false } = {}) {
  return useQuery({
    queryKey: [resourceRoot(path), 'list', path, params],
    queryFn: async () => (await api.get<Paginated<T>>(path, { params: compactParams(params) })).data,
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
    refetchInterval: options.refetchInterval,
  })
}

/** One record or a settings object: the response's `data`. Pass null to wait. */
export function useApiGet<T>(path: string | null, params?: object, options: { staleTime?: number; refetchInterval?: number } = {}) {
  return useQuery({
    queryKey: [resourceRoot(path ?? ''), 'get', path, params ?? null],
    queryFn: async () => (await api.get<{ data: T }>(path!, { params: params ? compactParams(params) : undefined })).data.data,
    enabled: path !== null,
    staleTime: options.staleTime,
    refetchInterval: options.refetchInterval,
  })
}

export interface ActionResult<T = unknown> {
  message: string
  data?: T
  count?: number
  skipped?: number
}

type Method = 'post' | 'patch' | 'put' | 'delete'

/**
 * A write: `request(input)` returns [method, path, body]. On success the
 * listed resources (default: the path's own) are refreshed.
 */
export function useApiAction<I, T = unknown>(request: (input: I) => [Method, string, unknown?], refresh?: string[]) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: I) => {
      const [method, path, body] = request(input)
      const response =
        method === 'delete' ? await api.delete<ActionResult<T>>(path, { data: body }) : await api[method]<ActionResult<T>>(path, body)
      return { ...response.data, path }
    },
    onSuccess: (result) =>
      Promise.all((refresh ?? [resourceRoot(result.path)]).map((root) => queryClient.invalidateQueries({ queryKey: [root] }))),
  })
}

/** Builds multipart form data from an object (files, arrays and booleans included). */
export function toFormData(values: Record<string, unknown>): FormData {
  const body = new FormData()
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null) continue
    if (Array.isArray(value)) value.forEach((item) => body.append(`${key}[]`, item instanceof Blob ? item : String(item)))
    else if (value instanceof Blob) body.append(key, value)
    else if (typeof value === 'boolean') body.append(key, value ? '1' : '0')
    else body.append(key, String(value))
  }
  return body
}
