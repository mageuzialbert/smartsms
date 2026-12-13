/** "FIRST_NAME" → "First name". */
export function tagLabel(tag: string): string {
  const words = tag.toLowerCase().replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
