import { Children, Fragment, isValidElement, type ReactNode } from 'react'
import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// The type scale in index.css: unregistered, text-body reads as a colour and text-ink would drop it.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['caption', 'meta', 'body', 'emphasis', 'title', 'heading', 'display', 'figure', 'hero'] } },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Whether a node renders anything: false and null do not count, and a Fragment counts by what is in it. */
export function hasContent(node: ReactNode): boolean {
  return Children.toArray(node).some((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment ? hasContent(child.props.children) : true,
  )
}
