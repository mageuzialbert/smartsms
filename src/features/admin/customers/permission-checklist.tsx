import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { togglePermissions, type PermissionGroup } from '@/features/account/permissions'

/** Customer permissions grouped by area, with "All / Clear" per group. The dashboard (access_backend) is always given, so it is left out. */
export function PermissionChecklist({
  groups,
  value,
  onChange,
  disabled,
}: {
  groups: readonly PermissionGroup[]
  value: string[]
  onChange: (value: string[]) => void
  disabled?: boolean
}) {
  const shown = groups
    .map((group) => ({ ...group, permissions: group.permissions.filter((item) => item.value !== 'access_backend') }))
    .filter((group) => group.permissions.length > 0)

  return (
    <div className="grid gap-5">
      {shown.map((group) => {
        const values = group.permissions.map((item) => item.value)
        const all = values.every((item) => value.includes(item))
        return (
          <fieldset key={group.category} className="grid gap-2" disabled={disabled}>
            <div className="flex items-center justify-between gap-3">
              <legend className="text-body font-semibold text-ink">{group.category}</legend>
              {!disabled && (
                <Button type="button" size="sm" variant="ghost" onClick={() => onChange(togglePermissions(value, values, !all))}>
                  {all ? 'Clear' : 'All'}
                </Button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {group.permissions.map((item) => (
                <label
                  key={item.value}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-card px-3 py-2 text-body text-ink transition hover:border-input"
                >
                  <Checkbox
                    checked={value.includes(item.value)}
                    disabled={disabled}
                    onCheckedChange={(on) => onChange(togglePermissions(value, [item.value], on === true))}
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}
