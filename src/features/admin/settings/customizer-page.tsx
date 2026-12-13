import { LayoutTemplate, Palette } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'

import { FormAlert, FormGrid, FormSection, SelectField, SwitchField } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { ErrorState, PageSkeleton } from '@/components/states'
import { sessionQueryKey } from '@/features/auth/session'
import { useApiGet } from '@/lib/resource'

import { Note, SaveRow } from './shared'
import { useSettingsSave } from './use-settings-save'

interface Customizer {
  layout_type: string
  skin: string
  navbar_color: string
  navbar_type: string
  footer_type: string
  layout_width: string
  sidebar_collapsed: boolean
  breadcrumbs: boolean
}

const SKINS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'bordered', label: 'Bordered (classic pages; light here)' },
  { value: 'semi-dark', label: 'Semi-dark (classic pages; light here)' },
]
const NAVBAR_COLORS = [
  { value: 'bg-primary', label: 'Primary' },
  { value: 'bg-secondary', label: 'Grey' },
  { value: 'bg-success', label: 'Green' },
  { value: 'bg-info', label: 'Blue' },
  { value: 'bg-warning', label: 'Orange' },
  { value: 'bg-danger', label: 'Red' },
  { value: 'bg-dark', label: 'Dark' },
  { value: 'bg-white', label: 'White' },
]

/** /admin/customizer (Blade: admin/ThemeCustomizer): the platform's default look, shared by this app and the classic pages. */
export function CustomizerPage() {
  const query = useApiGet<Customizer>('/admin/customizer')

  return (
    <>
      <PageHeader eyebrow="Settings" title="Theme customizer" description="The look everyone gets by default." />
      {query.isLoading && <PageSkeleton />}
      {query.error && (
        <div className="glass-panel rounded-xl">
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {query.data && <CustomizerForm settings={query.data} />}
    </>
  )
}

function CustomizerForm({ settings }: { settings: Customizer }) {
  const queryClient = useQueryClient()
  const form = useForm<Customizer>({ defaultValues: settings })
  // The shell reads these defaults from the session: reload it so they apply straight away.
  const { save, pending, formError } = useSettingsSave<Customizer>('put', '/admin/customizer', form, undefined, () =>
    queryClient.invalidateQueries({ queryKey: sessionQueryKey }),
  )

  const submit = form.handleSubmit((values) => save(values, values))

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormAlert message={formError} />
      <FormSection title="Everywhere" icon={Palette} description="Used by this app and by the classic pages.">
        <div className="grid gap-4">
          <FormGrid columns={2}>
            <SelectField control={form.control} name="skin" label="Colour scheme" required options={SKINS} />
            <SelectField
              control={form.control}
              name="layout_width"
              label="Page width"
              required
              options={[
                { value: 'full', label: 'Full width' },
                { value: 'boxed', label: 'Boxed (narrower, centred)' },
              ]}
            />
          </FormGrid>
          <div className="grid gap-3 md:grid-cols-2">
            <SwitchField control={form.control} name="sidebar_collapsed" label="Sidebar starts collapsed" description="Shows icons only until someone opens it." />
            <SwitchField control={form.control} name="breadcrumbs" label="Show breadcrumbs" description="The trail at the top of each page; the page title shows instead when off." />
          </div>
          <Note>Each person's own light/dark and sidebar choices on their device come first; these are the starting point.</Note>
        </div>
      </FormSection>
      <FormSection title="Classic pages only" icon={LayoutTemplate} description="Pages that are not rebuilt yet, and the payment pages.">
        <FormGrid columns={2}>
          <SelectField
            control={form.control}
            name="layout_type"
            label="Menu position"
            required
            options={[
              { value: 'vertical', label: 'Side menu' },
              { value: 'horizontal', label: 'Top menu' },
            ]}
          />
          <SelectField control={form.control} name="navbar_color" label="Top bar colour" required options={NAVBAR_COLORS} />
          <SelectField
            control={form.control}
            name="navbar_type"
            label="Top bar"
            required
            options={[
              { value: 'sticky', label: 'Stays at the top' },
              { value: 'floating', label: 'Floating' },
              { value: 'static', label: 'Scrolls away' },
            ]}
          />
          <SelectField
            control={form.control}
            name="footer_type"
            label="Footer"
            required
            options={[
              { value: 'static', label: 'At the end of the page' },
              { value: 'sticky', label: 'Always visible' },
              { value: 'hidden', label: 'Hidden' },
            ]}
          />
        </FormGrid>
        <SaveRow pending={pending} disabled={!form.formState.isDirty} />
      </FormSection>
    </form>
  )
}
