import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { compactParams } from '@/lib/resource'
import { downloadFile } from '@/lib/download'

/** Downloads an export from the API (an Excel file), with the list's filters. */
export function ExportButton({ path, params, fileName, label = 'Export' }: { path: string; params?: object; fileName: string; label?: string }) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await downloadFile(path, params ? compactParams(params) : undefined, fileName)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button variant="outline" onClick={run} disabled={busy}>
      {busy ? <Loader2 className="animate-spin" /> : <Download />}
      {label}
    </Button>
  )
}
