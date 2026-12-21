import { Children, type ReactNode } from 'react'

/**
 * A block of related sidebar entries. `block` puts the group on a soft background (the order modules);
 * `plain` relies on its heading and spacing. On the collapsed rail headings cannot show, so neighbouring
 * plain groups are separated by a hairline instead. A group without visible entries renders nothing.
 */
export function SidebarGroup({ label, tone = 'plain', collapsed, children }: { label?: string; tone?: 'plain' | 'block'; collapsed: boolean; children: ReactNode }) {
  const entries = Children.toArray(children)
  if (!entries.length) return null
  const block = tone === 'block'
  return (
    <div
      role={label ? 'group' : undefined}
      aria-label={label}
      data-sidebar-group={tone}
      // The block bleeds 4px into the nav padding so its entries stay aligned with the other groups.
      className={`space-y-1 ${block ? '-mx-1 rounded-xl bg-[#f3f3f4] p-1' : ''} ${collapsed && !block ? 'md:[[data-sidebar-group=plain]+&]:border-t md:[[data-sidebar-group=plain]+&]:border-border md:[[data-sidebar-group=plain]+&]:pt-3' : ''}`}
    >
      {label && <p className={`truncate px-3 pb-0.5 pt-1 text-[11px] font-semibold text-text-muted ${collapsed ? 'md:hidden' : ''}`} title={label} aria-hidden>{label}</p>}
      {entries}
    </div>
  )
}
