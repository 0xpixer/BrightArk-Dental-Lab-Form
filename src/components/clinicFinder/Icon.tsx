import { createElement } from 'react'
import type { IconNode } from 'lucide'

/** Renders a lucide icon on the server or client, decorative unless `label` is given. */
export function Icon({ node, className = 'h-4 w-4', label }: { node: IconNode; className?: string; label?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      className={className} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      {node.map(([tag, attrs], index) => createElement(tag, { key: index, ...attrs }))}
    </svg>
  )
}
