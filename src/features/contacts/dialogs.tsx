import { useId, useState, type FormEvent } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { fieldControl } from '@/components/form/form-kit'
import { describeError, errorMessage } from '@/lib/api'
import { downloadFile } from '@/lib/download'

import { useContactBatch, useCopyGroup, type GroupDetail } from './api'

/** "Copy group": a new group with the same fields, settings and contacts. */
export function CopyGroupDialog({
  group,
  open,
  onOpenChange,
}: {
  group: { uid: string; name: string } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const copy = useCopyGroup()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()

  // A new group opens the dialog with a fresh suggestion.
  const [shownFor, setShownFor] = useState<string | null>(null)
  if (open && group && shownFor !== group.uid) {
    setShownFor(group.uid)
    setName(`${group.name} copy`)
    setError(null)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!group) return
    if (!name.trim()) {
      setError('Give the new group a name.')
      return
    }
    copy.mutate(
      { uid: group.uid, name: name.trim() },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          onOpenChange(false)
          setShownFor(null)
          navigate(`/contacts/${result.data.uid}/show`)
        },
        onError: (failure) => setError(describeError(failure).fieldErrors.name ?? errorMessage(failure)),
      },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) setShownFor(null)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Copy {group?.name}</DialogTitle>
            <DialogDescription>The new group gets the same fields, settings, messages and contacts.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor={inputId}>New group name</Label>
            <Input
              id={inputId}
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={error ? true : undefined}
              className={fieldControl}
              autoFocus
            />
            {error && <p className="text-meta text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={copy.isPending}>
              {copy.isPending && <Loader2 className="animate-spin" />}
              Copy group
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Copy or move the ticked contacts to another group. */
export function TransferContactsDialog({
  group,
  action,
  ids,
  onOpenChange,
  onDone,
}: {
  group: GroupDetail
  /** null keeps the dialog closed. */
  action: 'copy' | 'move' | null
  ids: string[]
  onOpenChange: (open: boolean) => void
  onDone: () => void
}) {
  const batch = useContactBatch(group.uid)
  const [target, setTarget] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const verb = action === 'move' ? 'Move' : 'Copy'
  const count = ids.length

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!action) return
    if (!target) {
      setError('Choose the group.')
      return
    }
    batch.mutate(
      { action, ids, target_group: target },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          setTarget('')
          setError(null)
          onDone()
          onOpenChange(false)
        },
        onError: (failure) => setError(errorMessage(failure)),
      },
    )
  }

  return (
    <Dialog open={action !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>
              {verb} {count === 1 ? '1 contact' : `${count} contacts`}
            </DialogTitle>
            <DialogDescription>
              {action === 'move'
                ? `They leave ${group.name} and join the group you choose.`
                : `They stay in ${group.name} and are added to the group you choose.`}{' '}
              Numbers already in that group are skipped.
            </DialogDescription>
          </DialogHeader>
          {group.other_groups.length === 0 ? (
            <p className="text-body text-ink-muted">You have no other group yet. Create one first.</p>
          ) : (
            <div className="grid gap-1.5">
              <Label>Group</Label>
              <Select
                value={target}
                onValueChange={(value) => {
                  setTarget(value)
                  setError(null)
                }}
              >
                <SelectTrigger className={`${fieldControl} w-full`} aria-label="Group" aria-invalid={error ? true : undefined}>
                  <SelectValue placeholder="Choose a group" />
                </SelectTrigger>
                <SelectContent>
                  {group.other_groups.map((other) => (
                    <SelectItem key={other.uid} value={other.uid}>
                      {other.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {error && <p className="text-meta text-destructive">{error}</p>}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={batch.isPending || group.other_groups.length === 0}>
              {batch.isPending && <Loader2 className="animate-spin" />}
              {verb}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const EXTRA_COLUMNS = [
  { key: 'uid', label: 'Contact ID' },
  { key: 'status', label: 'Status' },
  { key: 'created_at', label: 'Added on' },
  { key: 'updated_at', label: 'Updated on' },
]

/** Export a group's contacts as CSV, with the columns the user ticks. */
export function ExportContactsDialog({ group, open, onOpenChange }: { group: GroupDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const columns = [...group.fields.map((field) => ({ key: field.tag, label: field.label })), ...EXTRA_COLUMNS]
  const [ticked, setTicked] = useState<string[]>(() => columns.map((column) => column.key))
  const [busy, setBusy] = useState(false)
  const allTicked = ticked.length === columns.length

  const run = async () => {
    if (ticked.length === 0) {
      toast.error('Tick at least one column.')
      return
    }
    setBusy(true)
    try {
      // Keep the order of the list, not the order of ticking.
      const fields = columns.map((column) => column.key).filter((key) => ticked.includes(key))
      await downloadFile(`/contact-groups/${group.uid}/contacts/export`, { fields }, `${group.name}.csv`)
      onOpenChange(false)
    } catch (failure) {
      toast.error(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export contacts</DialogTitle>
          <DialogDescription>A CSV file of every contact in {group.name}, with the columns ticked below.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1.5 text-body font-semibold text-ink">
            <Checkbox
              checked={allTicked ? true : ticked.length > 0 ? 'indeterminate' : false}
              onCheckedChange={(checked) => setTicked(checked === true ? columns.map((column) => column.key) : [])}
            />
            All columns
          </label>
          <div className="grid gap-0.5 border-t border-line-soft pt-1 sm:grid-cols-2">
            {columns.map((column) => (
              <label key={column.key} className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1.5 text-body text-ink">
                <Checkbox
                  checked={ticked.includes(column.key)}
                  onCheckedChange={(checked) =>
                    setTicked((current) => (checked === true ? [...current, column.key] : current.filter((key) => key !== column.key)))
                  }
                />
                <span className="truncate">{column.label}</span>
              </label>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={run} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Download />}
            Download CSV
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
