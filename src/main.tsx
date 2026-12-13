import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { RouterProvider } from 'react-router'

import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { brand } from '@/config/brand'
import { noteSessionEnded, sessionQueryKey } from '@/features/auth/session'
import { onUnauthorized } from '@/lib/api'
import { ToastSounds } from '@/lib/toast-sounds'
import { router } from '@/router'
import '@fontsource-variable/inter'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Retry network and server errors once; 4xx answers will not change on retry.
      retry: (failureCount, error) => {
        const status = isAxiosError(error) ? error.response?.status : undefined
        return failureCount < 1 && (status === undefined || status >= 500)
      },
    },
  },
})

// Session ended on the server (expired, signed out elsewhere): drop it so
// <RequireAuth> sends the user to the sign-in page.
onUnauthorized(() => {
  if (queryClient.getQueryData(sessionQueryKey)) {
    noteSessionEnded()
  }
  queryClient.setQueryData(sessionQueryKey, null)
})

document.title = brand.name

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>
        <RouterProvider router={router} />
        <Toaster position="top-right" richColors />
        <ToastSounds />
      </TooltipProvider>
    </QueryClientProvider>
  </StrictMode>,
)
