import { useState } from 'react'

/**
 * Today's date, read once when the component mounts. Keeps render pure (the
 * same props always render the same output) instead of calling new Date()
 * on every render.
 */
export function useToday(): Date {
  const [today] = useState(() => new Date())
  return today
}
