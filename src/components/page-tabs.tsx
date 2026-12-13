import type { ReactNode } from 'react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUrlFilters } from '@/hooks/use-url-filters'

const TAB =
  'h-10 flex-none px-0 text-body font-medium text-ink-muted hover:text-ink data-[state=active]:font-semibold data-[state=active]:text-ink after:bottom-[-1px]'

export interface PageTab {
  value: string
  label: string
  content: ReactNode
}

/** A page split in tabs; the open tab is kept in the address (?tab=) so it survives a reload and can be linked to. */
export function PageTabs({ tabs }: { tabs: PageTab[] }) {
  const filters = useUrlFilters()
  const requested = filters.get('tab')
  const tab = tabs.some((item) => item.value === requested) ? requested! : tabs[0]?.value

  return (
    <Tabs value={tab} onValueChange={(value) => filters.set({ tab: value === tabs[0]?.value ? null : value })} className="gap-4">
      <div className="-mx-1 overflow-x-auto px-1">
        <TabsList variant="line" className="h-10 w-full justify-start gap-5 rounded-none border-b border-line p-0">
          {tabs.map((item) => (
            <TabsTrigger key={item.value} value={item.value} className={TAB}>
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((item) => (
        <TabsContent key={item.value} value={item.value}>
          {item.content}
        </TabsContent>
      ))}
    </Tabs>
  )
}
