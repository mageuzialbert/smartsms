import { useRef } from 'react'
import { Camera, Loader2 } from 'lucide-react'

import { FormSection } from '@/components/form/form-kit'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { initials } from '@/features/admin/api'
import { classicUrl, useSession } from '@/features/auth/session'
import { toastHandlers } from '@/lib/notify'
import { toFormData, useApiAction } from '@/lib/resource'

/**
 * Someone's picture with upload and remove, for an admin editing another account.
 * `path` takes POST (multipart `image`) to upload and DELETE to remove.
 */
export function AvatarUpload({ name, imageUrl, path, disabled }: { name: string; imageUrl: string | null; path: string; disabled?: boolean }) {
  const session = useSession()
  const input = useRef<HTMLInputElement>(null)
  const upload = useApiAction((body: FormData) => ['post', path, body], ['admin'])
  const remove = useApiAction(() => ['delete', path], ['admin'])

  return (
    <FormSection title="Picture" icon={Camera}>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar className="size-16">
          {imageUrl && <AvatarImage src={classicUrl(session, imageUrl)} alt="" />}
          <AvatarFallback className="text-title font-bold">{initials(name)}</AvatarFallback>
        </Avatar>
        {!disabled && (
          <>
            <input
              ref={input}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              className="sr-only"
              aria-label="Choose a picture"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) upload.mutate(toFormData({ image: file }), toastHandlers())
              }}
            />
            <Button type="button" variant="outline" disabled={upload.isPending} onClick={() => input.current?.click()}>
              {upload.isPending && <Loader2 className="animate-spin" />}
              {imageUrl ? 'Change picture' : 'Upload picture'}
            </Button>
            {imageUrl && (
              <Button type="button" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(undefined, toastHandlers())}>
                Remove
              </Button>
            )}
            <p className="basis-full text-meta text-ink-soft">JPG, PNG, GIF or WebP, up to 4 MB.</p>
          </>
        )}
      </div>
    </FormSection>
  )
}
