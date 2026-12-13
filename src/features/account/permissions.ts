/** The permissions a parent can hand to a sub-account, grouped as GET /sub-accounts/permissions returns them. */
export interface PermissionGroup {
  category: string
  permissions: { value: string; label: string; default: boolean }[]
}

/** What a new sub-account starts with: the permissions marked default, without the dashboard (always given). */
export function permissionDefaults(groups: readonly PermissionGroup[]): string[] {
  return groups.flatMap((group) => group.permissions.filter((item) => item.default && item.value !== 'access_backend').map((item) => item.value))
}

/** Adds or removes `items` from `current`, keeping the order and no duplicates. */
export function togglePermissions(current: readonly string[], items: readonly string[], on: boolean): string[] {
  if (!on) return current.filter((item) => !items.includes(item))
  return [...current, ...items.filter((item) => !current.includes(item))]
}
