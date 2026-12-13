import { useEffect } from 'react'
import { useSonner } from 'sonner'

/**
 * Toast sounds: success, error and warning toasts
 * play public/audio/<type>.mp3 (e.g. "Settings saved", "Could not save").
 * Other toasts (info, loading, plain messages) stay silent.
 */
type SoundType = 'success' | 'error' | 'warning'

const SOUND_TYPES: ReadonlySet<string> = new Set<SoundType>(['success', 'error', 'warning'])

const players = new Map<SoundType, HTMLAudioElement>()

function player(type: SoundType): HTMLAudioElement {
  let audio = players.get(type)
  if (!audio) {
    audio = new Audio(`${import.meta.env.BASE_URL}audio/${type}.mp3`)
    audio.preload = 'auto'
    players.set(type, audio)
  }
  return audio
}

function play(type: SoundType) {
  const audio = player(type)
  audio.currentTime = 0
  // Browsers refuse sound until the page has had a click or key press: stay silent then.
  audio.play().catch(() => {})
}

/**
 * The type each visible toast last sounded with, so a toast sounds once, and a
 * loading toast that turns into a success or error sounds when it turns.
 * Module-level so StrictMode's repeated effects don't play twice.
 */
const heard = new Map<string | number, string | undefined>()

/** Plays the toast sounds. Mount once, beside the <Toaster />. */
export function ToastSounds() {
  const { toasts } = useSonner()

  useEffect(() => {
    for (const toast of toasts) {
      if (heard.get(toast.id) === toast.type) continue
      heard.set(toast.id, toast.type)
      if (toast.type && SOUND_TYPES.has(toast.type)) play(toast.type as SoundType)
    }
    const visible = new Set(toasts.map((toast) => toast.id))
    for (const id of heard.keys()) {
      if (!visible.has(id)) heard.delete(id)
    }
  }, [toasts])

  return null
}
