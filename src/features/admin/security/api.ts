/** Shapes of the admin security and administrator endpoints (API\V1\Admin\Blacklist, SpamWord, BlockedSenderId, Role, Administrator) and their pure helpers. */

import type { FieldOption } from '@/components/form/form-kit'

// ── Security lists ──────────────────────────────────────────────────────────

export interface AdminBlacklistRow {
  uid: string
  number: string
  reason: string | null
  /** The customer whose list it is; null for an admin entry, which applies to every customer. */
  customer: { uid: string; name: string; email: string } | null
  created_at: string | null
}

export interface SpamWordRow {
  uid: string
  word: string
  created_at: string | null
}

export interface BlockedSenderIdRow {
  uid: string
  sender_id: string
  reason: string | null
  created_at: string | null
}

/** The words a spam-word entry adds: one per line, trimmed, without repeats (any case). Mirrors SpamWordController::store. */
export function spamWords(text: string): string[] {
  const seen = new Set<string>()
  const words: string[] = []
  for (const line of text.split(/\r\n|\r|\n/)) {
    const word = line.trim()
    if (!word || seen.has(word.toLowerCase())) continue
    seen.add(word.toLowerCase())
    words.push(word)
  }
  return words
}

// ── Roles ───────────────────────────────────────────────────────────────────

export interface RoleRow {
  uid: string
  name: string
  status: boolean
  admins: number
  permissions_count: number
  /** False when the role has permissions the signed-in admin lacks. */
  can_manage: boolean
  created_at: string | null
}

export interface RoleDetail extends RoleRow {
  permissions: string[]
  holders: { uid: string; name: string; email: string }[]
}

export interface PermissionCatalog {
  groups: { category: string; permissions: { value: string; label: string }[] }[]
  /** What the signed-in admin may grant: everything for the super admin, otherwise their own permissions. */
  grantable: string[]
}

/** Groups narrowed to the permissions matching `search` (category or label), keeping group order. */
export function filterPermissionGroups(groups: PermissionCatalog['groups'], search: string): PermissionCatalog['groups'] {
  const needle = search.trim().toLowerCase()
  if (!needle) return groups
  return groups
    .map((group) =>
      group.category.toLowerCase().includes(needle)
        ? group
        : { ...group, permissions: group.permissions.filter((item) => item.label.toLowerCase().includes(needle) || item.value.toLowerCase().includes(needle)) },
    )
    .filter((group) => group.permissions.length > 0)
}

/** The permission new roles start with: without it, holders cannot open the admin portal. */
export const PORTAL_PERMISSION = 'access backend'

// ── Administrators ──────────────────────────────────────────────────────────

export interface AdministratorRow {
  uid: string
  name: string
  email: string
  image_url: string | null
  status: boolean
  roles: { uid: string; name: string; status: boolean }[]
  is_me: boolean
  /** False for yourself and for admins with permissions you lack. */
  can_manage: boolean
  last_access_at: string | null
  created_at: string | null
}

export interface AdministratorDetail extends AdministratorRow {
  first_name: string
  last_name: string | null
  locale: string | null
  timezone: string | null
}

export interface AdministratorOptions {
  /** Roles the signed-in admin may hand out. */
  roles: FieldOption[]
  /** Every role, for the list filter. */
  all_roles: FieldOption[]
  languages: FieldOption[]
}
