import { useState } from 'react'
import { KeyRound, Loader2, LogIn, LogOut, Plus, X } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { FormSection, fieldControl } from '@/components/form/form-kit'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { errorMessage } from '@/lib/api'

import { useAddKeyword, useRemoveKeyword, type GroupDetail } from './api'

type KeywordType = 'opt_in' | 'opt_out'

const COPY: Record<KeywordType, { title: string; description: string; icon: typeof LogIn }> = {
  opt_in: {
    title: 'Opt-in keywords',
    description: 'People who text one of these keywords join this group.',
    icon: LogIn,
  },
  opt_out: {
    title: 'Opt-out keywords',
    description: 'People in this group who text one of these keywords leave it.',
    icon: LogOut,
  },
}

/** The Keywords tab: which of the customer's keywords add people to or remove them from the group. */
export function GroupKeywordsTab({ group }: { group: GroupDetail }) {
  if (group.keywords.available.length === 0 && group.keywords.opt_in.length === 0 && group.keywords.opt_out.length === 0) {
    return (
      <div className="glass-panel flex max-w-3xl flex-col items-center gap-3 rounded-xl px-6 py-12 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
          <KeyRound className="size-5" />
        </span>
        <h2 className="font-semibold text-ink">You have no keywords yet</h2>
        <p className="max-w-sm text-body text-ink-muted">Buy a keyword first; then people can text it to join or leave this group.</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/keywords">Go to keywords</Link>
        </Button>
      </div>
    )
  }
  return (
    <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
      <KeywordList group={group} type="opt_in" />
      <KeywordList group={group} type="opt_out" />
    </div>
  )
}

function KeywordList({ group, type }: { group: GroupDetail; type: KeywordType }) {
  const add = useAddKeyword(group.uid)
  const remove = useRemoveKeyword(group.uid)
  const [choice, setChoice] = useState('')
  const used = group.keywords[type]
  const usedNames = new Set(used.map((keyword) => keyword.keyword))
  const options = group.keywords.available.filter((keyword) => !usedNames.has(keyword))
  const { title, description, icon } = COPY[type]

  const submit = () => {
    if (!choice) return
    add.mutate(
      { type, keyword: choice },
      {
        onSuccess: (result) => {
          toast.success(result.message)
          setChoice('')
        },
        onError: (error) => toast.error(errorMessage(error)),
      },
    )
  }

  return (
    <FormSection title={title} description={description} icon={icon}>
      <div className="grid gap-4">
        {used.length === 0 ? (
          <p className="text-body text-ink-soft">None yet.</p>
        ) : (
          <ul className="flex flex-wrap gap-2" aria-label={title}>
            {used.map((keyword) => {
              const removing = remove.isPending && remove.variables?.keywordUid === keyword.uid
              return (
                <li key={keyword.uid} className="inline-flex h-8 items-center gap-1 rounded-full border border-line bg-card pr-1 pl-3 font-mono text-body font-semibold text-ink">
                  {keyword.keyword}
                  <button
                    type="button"
                    aria-label={`Remove ${keyword.keyword}`}
                    disabled={removing}
                    onClick={() =>
                      remove.mutate(
                        { type, keywordUid: keyword.uid },
                        {
                          onSuccess: (result) => toast.success(result.message),
                          onError: (error) => toast.error(errorMessage(error)),
                        },
                      )
                    }
                    className="inline-grid size-6 place-items-center rounded-full text-ink-soft hover:bg-destructive-soft hover:text-destructive"
                  >
                    {removing ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="flex gap-2">
          <Select value={choice} onValueChange={setChoice} disabled={options.length === 0}>
            <SelectTrigger className={`${fieldControl} w-full`} aria-label={`Keyword to add to ${title.toLowerCase()}`}>
              <SelectValue placeholder={options.length === 0 ? 'No other keyword' : 'Choose a keyword'} />
            </SelectTrigger>
            <SelectContent>
              {options.map((keyword) => (
                <SelectItem key={keyword} value={keyword}>
                  {keyword}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" className="h-10" disabled={!choice || add.isPending} onClick={submit}>
            {add.isPending ? <Loader2 className="animate-spin" /> : <Plus />}
            Add
          </Button>
        </div>
      </div>
    </FormSection>
  )
}
