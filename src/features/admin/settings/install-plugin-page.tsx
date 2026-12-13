import { useState } from 'react'
import { PackagePlus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { FileInput } from '@/components/form/file-input'
import { FormActions, FormAlert, FormSection, SwitchField, TextField } from '@/components/form/form-kit'
import { applyServerErrors } from '@/components/form/form-utils'
import { PageHeader } from '@/components/page-header'
import { Label } from '@/components/ui/label'
import { toFormData, useApiAction } from '@/lib/resource'

import { Note } from './shared'

interface Values {
  purchase_code: string
  overwrite: boolean
  file: string
}

/** /admin/install-plugin (Blade: admin/Plugins/install): upload a plugin package. */
export function InstallPluginPage() {
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<Values>({ defaultValues: { purchase_code: '', overwrite: false, file: '' } })
  const install = useApiAction((body: FormData) => ['post', '/admin/plugins/install', body], ['admin'])

  const submit = form.handleSubmit((values) => {
    setFormError(null)
    if (!file) {
      form.setError('file', { message: 'Choose the plugin zip file.' })
      return
    }
    install.mutate(toFormData({ purchase_code: values.purchase_code.trim(), overwrite: values.overwrite, file }), {
      onSuccess: (result) => {
        toast.success(result.message)
        navigate('/admin/plugins')
      },
      onError: (error) => setFormError(applyServerErrors(form, error)),
    })
  })

  const fileError = form.formState.errors.file?.message

  return (
    <>
      <PageHeader eyebrow="Plugins" title="Install a plugin" description="Upload the zip you received with the plugin." />
      <form onSubmit={submit} noValidate className="grid gap-4">
        <FormAlert message={formError} />
        <FormSection title="Plugin package" icon={PackagePlus}>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="plugin-file" className="gap-1 text-body font-semibold text-ink">
                Zip file <span className="text-destructive">*</span>
              </Label>
              <FileInput
                id="plugin-file"
                accept=".zip,application/zip"
                file={file}
                invalid={!!fileError}
                onChange={(next) => (setFile(next), form.clearErrors('file'))}
              />
              {fileError && <p className="text-meta text-destructive">{fileError}</p>}
            </div>
            <TextField
              control={form.control}
              name="purchase_code"
              label="Purchase code"
              required
              autoComplete="off"
              description="The plugin's own purchase code; it is checked with the seller before installing."
            />
            <SwitchField control={form.control} name="overwrite" label="Replace the installed version" description="Turn on to update a plugin that is already installed." />
            <Note>Installing adds the plugin's code and database tables. Back up the files and the database first.</Note>
          </div>
        </FormSection>
        <FormActions cancelTo="/admin/plugins" submitting={install.isPending} submitLabel="Install plugin" />
      </form>
    </>
  )
}
