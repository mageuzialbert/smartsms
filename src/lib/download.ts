import { isAxiosError } from 'axios'

import { api, describeError } from '@/lib/api'

/** The file name in a Content-Disposition header, if any. */
export function fileNameFromDisposition(header: string | undefined | null): string | null {
  if (!header) return null
  const encoded = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(header)
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1].trim().replace(/^"|"$/g, ''))
    } catch {
      // Fall through to the plain name.
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header)
  return plain?.[1]?.trim() ?? null
}

/**
 * Downloads a file from the API with the session cookie and saves it. Errors
 * are thrown as an Error with the server's message (the body of a failed
 * blob request is JSON inside a Blob).
 */
export async function downloadFile(path: string, params?: Record<string, unknown>, fallbackName = 'download'): Promise<void> {
  try {
    const response = await api.get<Blob>(path, { params, responseType: 'blob' })
    const name = fileNameFromDisposition(response.headers['content-disposition'] as string | undefined) ?? fallbackName
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) {
    if (isAxiosError(error) && error.response?.data instanceof Blob) {
      try {
        const body = JSON.parse(await error.response.data.text()) as { message?: string; errors?: Record<string, string[]> }
        const first = body.errors ? Object.values(body.errors)[0]?.[0] : undefined
        throw new Error(first ?? body.message ?? describeError(error).message)
      } catch (parsed) {
        if (parsed instanceof Error && !(parsed instanceof SyntaxError)) throw parsed
      }
    }
    throw new Error(describeError(error).message)
  }
}
