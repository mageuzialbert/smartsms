import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/lib/api'
import type { Paginated } from '@/types/api'

import type { Delimiter } from './helpers'

export type { Delimiter }
export { contactName } from './helpers'

/**
 * Contact groups, their contacts and imports: /api/v1/contact-groups
 * (app/Http/Controllers/API/V1/Customer/Contact*Controller.php).
 */

export interface GroupRow {
  uid: string
  name: string
  /** Active groups can be chosen when sending. */
  status: boolean
  total: number
  subscribed: number
  unsubscribed: number
  created_at: string | null
  updated_at: string | null
}

export type FieldType = 'text' | 'number' | 'date' | 'datetime' | 'textarea'

export interface GroupField {
  uid: string
  label: string
  type: FieldType | string
  /** Upper-case key, used in messages as {TAG} and in import files. */
  tag: string
  default_value: string | null
  required: boolean
  visible: boolean
  is_phone: boolean
}

export interface GroupKeyword {
  uid: string
  keyword: string
}

export interface GroupDetail extends GroupRow {
  sender_id: string | null
  send_welcome_sms: boolean
  unsubscribe_notification: boolean
  send_keyword_message: boolean
  messages: { signup_sms: string | null; welcome_sms: string | null; unsubscribe_sms: string | null }
  fields: GroupField[]
  keywords: { opt_in: GroupKeyword[]; opt_out: GroupKeyword[]; available: string[] }
  sender: { verification: boolean; sender_ids: string[]; phone_numbers: string[] }
  /** The customer's other groups, for copying and moving contacts. */
  other_groups: { uid: string; name: string }[]
  /** Public sign-up and opt-out pages on the classic app (use classicUrl). */
  public_paths: { subscribe: string; unsubscribe: string }
}

export type ContactStatus = 'subscribe' | 'unsubscribe'

export interface ContactRow {
  uid: string
  phone: string
  status: ContactStatus | string
  /** Field values by tag. */
  values: Record<string, string>
  created_at: string | null
  updated_at: string | null
}

export interface ImportJob {
  id: number
  status: 'queued' | 'running' | 'done' | 'failed' | string
  total: number
  processed: number
  failed: number
  percentage: number
  message: string | null
  error: string | null
  has_failed_rows: boolean
  created_at: string | null
}

export interface UploadedImport {
  /** Name of the uploaded file on the server, sent back to run the import. */
  file: string
  headers: string[]
  total: number
  /** First rows, in header order. */
  preview: string[][]
  /** Column → field uid, from matching names. */
  suggested: Record<string, string>
}


export interface ListParams {
  page: number
  search: string
  sort: string
  status: string | null
}

/** Drops empty values so they are not sent as "?search=". */
export function compact(params: object) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== null && value !== ''))
}

const keys = {
  groups: ['contact-groups'] as const,
  group: (uid: string) => ['contact-groups', 'detail', uid] as const,
  contacts: (uid: string) => ['contact-groups', 'contacts', uid] as const,
  imports: (uid: string) => ['contact-groups', 'imports', uid] as const,
}

// ── Groups ───────────────────────────────────────────────────────────────────

export function useGroups(params: ListParams) {
  return useQuery({
    queryKey: [...keys.groups, 'list', params],
    queryFn: async () => (await api.get<Paginated<GroupRow>>('/contact-groups', { params: compact(params) })).data,
    placeholderData: keepPreviousData,
  })
}

export function useGroup(uid: string) {
  return useQuery({
    queryKey: keys.group(uid),
    queryFn: async () => (await api.get<{ data: GroupDetail }>(`/contact-groups/${uid}`)).data.data,
  })
}

/** Every change to a group or its contacts can change the lists and counts. */
function useInvalidateGroups() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: keys.groups })
}

export function useCreateGroup() {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (input: { name: string }) =>
      (await api.post<{ data: GroupRow; message: string }>('/contact-groups', input)).data,
    onSuccess: invalidate,
  })
}

export interface GroupSettingsInput {
  name: string
  originator: 'sender_id' | 'phone_number' | null
  sender_id: string | null
  phone_number: string | null
  send_welcome_sms: boolean
  unsubscribe_notification: boolean
  send_keyword_message: boolean
}

export function useUpdateGroup(uid: string) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (input: GroupSettingsInput) =>
      (await api.patch<{ data: GroupRow; message: string }>(`/contact-groups/${uid}`, input)).data,
    onSuccess: invalidate,
  })
}

export function useSaveMessages(uid: string) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (input: GroupDetail['messages']) =>
      (await api.put<{ message: string }>(`/contact-groups/${uid}/messages`, input)).data,
    onSuccess: invalidate,
  })
}

export type FieldInput = Omit<GroupField, 'uid' | 'is_phone'> & { uid: string | null }

export function useSaveFields(uid: string) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (fields: FieldInput[]) =>
      (await api.put<{ data: GroupField[]; message: string }>(`/contact-groups/${uid}/fields`, { fields })).data,
    onSuccess: invalidate,
  })
}

export function useDeleteGroup() {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (uid: string) => (await api.delete<{ message: string }>(`/contact-groups/${uid}`)).data,
    onSuccess: invalidate,
  })
}

export type GroupBatchAction = 'enable' | 'disable' | 'destroy'

export function useGroupBatch() {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (input: { action: GroupBatchAction; ids: string[] }) =>
      (await api.post<{ message: string; count: number }>('/contact-groups/batch', input)).data,
    onSuccess: invalidate,
  })
}

export function useCopyGroup() {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async ({ uid, name }: { uid: string; name: string }) =>
      (await api.post<{ data: GroupRow; queued: boolean; message: string }>(`/contact-groups/${uid}/copy`, { name })).data,
    onSuccess: invalidate,
  })
}

export function useAddKeyword(uid: string) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (input: { type: 'opt_in' | 'opt_out'; keyword: string }) =>
      (await api.post<{ data: GroupKeyword; message: string }>(`/contact-groups/${uid}/keywords`, input)).data,
    onSuccess: invalidate,
  })
}

export function useRemoveKeyword(uid: string) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async ({ type, keywordUid }: { type: 'opt_in' | 'opt_out'; keywordUid: string }) =>
      (await api.delete<{ message: string }>(`/contact-groups/${uid}/keywords/${type}/${keywordUid}`)).data,
    onSuccess: invalidate,
  })
}

// ── Contacts ─────────────────────────────────────────────────────────────────

export function useContacts(uid: string, params: ListParams) {
  return useQuery({
    queryKey: [...keys.contacts(uid), params],
    queryFn: async () =>
      (await api.get<Paginated<ContactRow>>(`/contact-groups/${uid}/contacts`, { params: compact(params) })).data,
    placeholderData: keepPreviousData,
  })
}

export function useContact(uid: string, contactUid: string | null) {
  return useQuery({
    queryKey: [...keys.contacts(uid), 'one', contactUid],
    queryFn: async () => (await api.get<{ data: ContactRow }>(`/contact-groups/${uid}/contacts/${contactUid}`)).data.data,
    enabled: contactUid !== null,
    staleTime: 0,
  })
}

/** Values keyed by field tag. */
export type ContactInput = Record<string, string>

export function useSaveContact(uid: string, contactUid: string | null) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (input: ContactInput) => {
      const { data } = contactUid
        ? await api.patch<{ data: ContactRow; message: string }>(`/contact-groups/${uid}/contacts/${contactUid}`, input)
        : await api.post<{ data: ContactRow; message: string }>(`/contact-groups/${uid}/contacts`, input)
      return data
    },
    onSuccess: invalidate,
  })
}

export function useDeleteContact(uid: string) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (contactUid: string) =>
      (await api.delete<{ message: string }>(`/contact-groups/${uid}/contacts/${contactUid}`)).data,
    onSuccess: invalidate,
  })
}

export type ContactBatchAction = 'subscribe' | 'unsubscribe' | 'destroy' | 'copy' | 'move'

export function useContactBatch(uid: string) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (input: { action: ContactBatchAction; ids: string[]; target_group?: string }) =>
      (await api.post<{ message: string; count: number; skipped?: number }>(`/contact-groups/${uid}/contacts/batch`, input)).data,
    onSuccess: invalidate,
  })
}

// ── Imports ──────────────────────────────────────────────────────────────────

export function usePasteImport(uid: string) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (input: { numbers: string; delimiter: Delimiter }) =>
      (
        await api.post<{ data: { total: number; processed: number; skipped: number }; message: string }>(
          `/contact-groups/${uid}/import/paste`,
          input,
        )
      ).data,
    onSuccess: invalidate,
  })
}

export function useUploadImport(uid: string) {
  return useMutation({
    mutationFn: async (file: File) => {
      const body = new FormData()
      body.append('file', file)
      return (await api.post<{ data: UploadedImport }>(`/contact-groups/${uid}/import/upload`, body)).data.data
    },
  })
}

export function useRunImport(uid: string) {
  const invalidate = useInvalidateGroups()
  return useMutation({
    mutationFn: async (input: { file: string; mapping: Record<string, string | null> }) =>
      (await api.post<{ data: ImportJob; message: string }>(`/contact-groups/${uid}/import/run`, input)).data,
    onSuccess: invalidate,
  })
}

/** The import history; checks again every few seconds while an import runs. */
export function useImportHistory(uid: string) {
  return useQuery({
    queryKey: keys.imports(uid),
    queryFn: async () => (await api.get<{ data: ImportJob[] }>(`/contact-groups/${uid}/imports`)).data.data,
    refetchInterval: (query) =>
      query.state.data?.some((job) => job.status === 'queued' || job.status === 'running') ? 3000 : false,
  })
}

export const DELIMITER_OPTIONS: { value: Delimiter; label: string }[] = [
  { value: 'new_line', label: 'One per line' },
  { value: ',', label: 'Comma (,)' },
  { value: ';', label: 'Semicolon (;)' },
  { value: '|', label: 'Bar (|)' },
  { value: 'tab', label: 'Tab' },
]
