import { useState } from 'react'
import { Loader2, Play, QrCode, RefreshCw, RotateCcw, Smartphone, Trash2 } from 'lucide-react'
import { useParams } from 'react-router'
import { toast } from 'sonner'

import { ConfirmButton } from '@/components/confirm-button'
import { FormSection } from '@/components/form/form-kit'
import { PageHeader } from '@/components/page-header'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { api, describeError } from '@/lib/api'
import { toastHandlers } from '@/lib/notify'
import { useApiAction, useApiGet } from '@/lib/resource'

import type { WhatsenderDevice } from './api'
import { QueryPanel } from './shared'

type DeviceAction = 'start' | 'reboot' | 'reset' | 'sync'

/** /admin/sending-servers/:uid/device (Blade: admin/SendingServer/device_details): the WhatsApp phone behind a WhatSender server. */
export function DevicePage() {
  const { uid = '' } = useParams()
  const query = useApiGet<WhatsenderDevice>(`/admin/sending-servers/${uid}/device`)
  const action = useApiAction((name: DeviceAction) => ['post', `/admin/sending-servers/${uid}/device/${name}`], ['admin'])
  const [qr, setQr] = useState<string | null>(null)
  const [loadingQr, setLoadingQr] = useState(false)
  const device = query.data

  const showQr = async () => {
    setLoadingQr(true)
    try {
      const response = await api.get<{ data: { image: string } }>(`/admin/sending-servers/${uid}/device/qr`)
      setQr(response.data.data.image)
    } catch (error) {
      toast.error(describeError(error).message)
    } finally {
      setLoadingQr(false)
    }
  }

  const run = (name: DeviceAction) => (close?: () => void) => action.mutate(name, toastHandlers(close))

  return (
    <>
      <PageHeader
        eyebrow="Sending servers"
        title={device?.alias ?? 'WhatsApp device'}
        description={
          device && (
            <span className="inline-flex flex-wrap items-center gap-2">
              <StatusPill tone={device.session === 'online' ? 'success' : 'warning'}>{device.session ? `Session ${device.session}` : 'No session'}</StatusPill>
              {device.phone}
            </span>
          )
        }
      />
      <QueryPanel query={query} />
      {device && (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <FormSection title="Device" icon={Smartphone}>
            <dl className="grid gap-x-6 gap-y-3 text-body sm:grid-cols-2">
              <Item label="Phone" value={device.phone} />
              <Item label="WhatsApp ID" value={device.wid} />
              <Item label="Device ID" value={device.id} />
              <Item label="Status" value={device.status} />
              <Item label="Plan" value={device.plan} />
              <Item label="Battery" value={device.battery !== null ? `${device.battery}%` : null} />
              <Item label="Account" value={device.is_business ? 'WhatsApp Business' : 'WhatsApp'} />
              <Item label="WhatsApp version" value={device.wa_version} />
              <Item label="Phone model" value={device.platform} />
              <Item label="OS version" value={device.os_version} />
            </dl>
          </FormSection>
          <FormSection title="Session">
            <div className="grid gap-2">
              <Button variant="outline" disabled={loadingQr} onClick={showQr}>
                {loadingQr ? <Loader2 className="animate-spin" /> : <QrCode />}
                Scan QR code
              </Button>
              <Button variant="outline" disabled={action.isPending} onClick={() => run('start')()}>
                <Play />
                Start session
              </Button>
              <Button variant="outline" disabled={action.isPending} onClick={() => run('sync')()}>
                <RefreshCw />
                Sync status
              </Button>
              <ConfirmButton title="Reboot the session?" description="Messages pause while WhatsApp reconnects." pending={action.isPending} onConfirm={run('reboot')}>
                <RotateCcw />
                Reboot session
              </ConfirmButton>
              <ConfirmButton title="Reset the session?" description="The session is recreated and its message queue is emptied. You may need to scan the QR code again." pending={action.isPending} onConfirm={run('reset')}>
                <Trash2 />
                Reset session
              </ConfirmButton>
            </div>
          </FormSection>
        </div>
      )}
      <Dialog open={qr !== null} onOpenChange={(open) => !open && setQr(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Link WhatsApp</DialogTitle>
            <DialogDescription>On the phone, open WhatsApp › Linked devices › Link a device, and scan this code.</DialogDescription>
          </DialogHeader>
          {qr && <img src={qr} alt="WhatsApp QR code" className="mx-auto w-64 rounded-lg bg-white p-2" />}
        </DialogContent>
      </Dialog>
    </>
  )
}

function Item({ label, value }: { label: string; value: string | number | null }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-meta text-ink-muted">{label}</dt>
      <dd className="font-medium text-ink">{value ?? '—'}</dd>
    </div>
  )
}
