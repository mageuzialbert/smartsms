import { useEffect } from 'react'
import { Outlet, useNavigation } from 'react-router'

import { AppSidebar } from '@/components/layout/app-sidebar'
import { ImpersonationBanner } from '@/components/layout/impersonation-banner'
import { ShellProvider, useShell } from '@/components/layout/shell-context'
import { Topbar } from '@/components/layout/topbar'
import { useSession } from '@/features/auth/session'
import { applyDefaultTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

export function AppShell() {
  const theme = useSession().app.theme
  // The platform's light/dark default (theme customizer), unless this device has its own choice.
  useEffect(() => {
    if (theme) applyDefaultTheme(theme.appearance)
  }, [theme])

  return (
    <ShellProvider defaultCollapsed={theme?.sidebar_collapsed ?? false}>
      <ShellLayout boxed={theme?.layout_width === 'boxed'} />
    </ShellProvider>
  )
}

function ShellLayout({ boxed }: { boxed: boolean }) {
  const { collapsed, focus } = useShell()
  const fullscreen = focus === 'fullscreen'

  // Full-height screens size themselves under the top bar, which is hidden in full screen.
  useEffect(() => {
    if (fullscreen) document.documentElement.style.setProperty('--shell-top', '0px')
  }, [fullscreen])
  const navigation = useNavigation()

  return (
    <div className="min-h-svh">
      {/* The next screen's code is downloading; the bar only shows if that takes a moment. */}
      {navigation.state === 'loading' && <div role="progressbar" aria-label="Opening page" className="nav-progress" />}
      <a
        href="#main"
        className="sr-only rounded-lg bg-brand-900 px-3 py-2 dark:bg-brand-50 text-body font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200]"
      >
        Skip to content
      </a>

      {!fullscreen && <AppSidebar />}

      <div
        className={cn(
          'flex min-h-svh min-w-0 flex-col transition-[padding] duration-300 ease-out',
          !fullscreen && (collapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]'),
        )}
      >
        <ImpersonationBanner />
        {!fullscreen && <Topbar />}
        <main id="main" tabIndex={-1} className="relative min-w-0 flex-1 p-4 outline-none md:p-6">
          {/* No entrance animation: a screen shows the moment it is ready. */}
          <div className={cn('mx-auto h-full', boxed ? 'max-w-[1200px]' : 'max-w-[1600px]')}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
