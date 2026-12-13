import { useCallback } from 'react'

import { useSession } from '@/features/auth/session'
import type { Session } from '@/types/api'

/**
 * Mirrors EloquentAccountRepository::hasPermission() in the Laravel app:
 * user id 1 (super admin) passes every check; everyone else needs the
 * ability in their permission list.
 */
function hasPermission(session: Session, permission: string): boolean {
  return session.is_super_admin || session.permissions.includes(permission)
}

/** True when the user has at least one of the permissions (or none are required). */
export function canAny(session: Session, permissions: readonly string[] | undefined): boolean {
  if (!permissions || permissions.length === 0) {
    return true
  }
  return permissions.some((permission) => hasPermission(session, permission))
}

/** `const can = useCan(); can('view_reports')` */
export function useCan() {
  const session = useSession()
  return useCallback((...permissions: string[]) => canAny(session, permissions), [session])
}
