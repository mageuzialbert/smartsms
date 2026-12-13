import { Lock } from 'lucide-react'
import { Link, Outlet } from 'react-router'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useCan } from '@/lib/permissions'

/**
 * Layout route that renders its child routes only for users with at least one
 * of the permissions. The API enforces the same rule; this avoids showing a
 * screen full of failed requests.
 */
export function RequirePermission({ permissions }: { permissions: string[] }) {
  const can = useCan()

  if (!can(...permissions)) {
    return (
      <Card className="mx-auto mt-10 max-w-md items-center gap-3 px-6 py-12 text-center shadow-xs">
        <Lock className="size-6 text-muted-foreground" />
        <h1 className="text-lg font-semibold">No access</h1>
        <p className="text-sm text-muted-foreground">Your role does not include this screen. Ask an administrator if you need it.</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/">Go to dashboard</Link>
        </Button>
      </Card>
    )
  }

  return <Outlet />
}
