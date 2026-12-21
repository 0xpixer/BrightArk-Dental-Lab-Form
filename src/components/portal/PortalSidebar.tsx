'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarCheck, CalendarDays, CircleHelp, MessageCircleQuestion, Boxes, Box, CircleDollarSign, CirclePlus, ExternalLink, Globe2, LayoutDashboard, LayoutGrid, List, ListChecks, PanelLeftClose, PanelLeftOpen, Plus, UserCircle, UserRoundCog, Wallet, type IconNode } from 'lucide'
import { useSidebarCollapse } from '@/hooks/useSidebarCollapse'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { AcademyNav } from '@/components/academy/AcademyNav'
import { ClearAlignerActiveIcon, ClearAlignerIcon, OcclusalPositionerActiveIcon, OcclusalPositionerIcon, ToothIcon, ToothPolishedIcon } from '@/components/ui/dentalIcons'
import { ClearAlignerGlyph } from '@/components/ui/ClearAlignerGlyph'
import { SidebarBannerCarousel } from '@/components/sidebar/SidebarBannerCarousel'
import { SidebarGroup } from '@/components/sidebar/SidebarGroup'
import { SidebarModule } from '@/components/sidebar/SidebarModule'
import { InstallAppButton } from '@/components/installApp/InstallAppButton'
import { OnboardingTour } from '@/components/onboarding/OnboardingTour'
import { MobileDrawerBackdrop, MobileDrawerClose, MobileTopBar, sidebarAsideClass, useMobileDrawer } from '@/components/sidebar/MobileNav'
import { useT } from '@/lib/i18n/client'

const MODULES: Array<{ id: string; label: string; icon: IconNode; hoverIcon: IconNode; items: Array<{ href: string; label: string; icon: IconNode; hoverIcon: IconNode; external?: boolean }> }> = [
  { id: 'idesign', label: 'Clear Aligners', icon: ClearAlignerIcon, hoverIcon: ClearAlignerActiveIcon, items: [
    { href: '/portal/idesign/orders', label: 'My Orders', icon: List, hoverIcon: ListChecks },
    { href: '/portal/idesign/orders/new', label: 'New Orders', icon: Plus, hoverIcon: CirclePlus },
  ] },
  { id: 'positioner', label: 'Occlusal Positioner', icon: OcclusalPositionerIcon, hoverIcon: OcclusalPositionerActiveIcon, items: [
    { href: '/portal/occlusal-positioner/orders', label: 'My Orders', icon: List, hoverIcon: ListChecks },
    { href: '/portal/occlusal-positioner/orders/new', label: 'New Orders', icon: Plus, hoverIcon: CirclePlus },
  ] },
  { id: 'dental', label: 'Dental Lab Orders', icon: ToothIcon, hoverIcon: ToothPolishedIcon, items: [
    { href: '/portal/orders', label: 'Orders', icon: List, hoverIcon: ListChecks },
    { href: '/portal/orders/new', label: 'New Order', icon: Plus, hoverIcon: CirclePlus },
  ] },
]

export function PortalSidebar({ userId, username, displayName: name, role, financeVisible = true, tourEligible = false }: { userId?: string; username: string; displayName?: string | null; role: string; financeVisible?: boolean; tourEligible?: boolean }) {
  const t = useT()
  const pathname = usePathname()
  const displayName = name?.trim() || username
  const profileActive = pathname.startsWith('/portal/profile')
  const { collapsed, toggleCollapsed } = useSidebarCollapse()
  const showLabels = !collapsed
  const drawer = useMobileDrawer(pathname)
  const activeModule = MODULES.find((module) => module.items.some((item) => isActive(pathname, item.href)))?.id ?? null
  const [openModule, setOpenModule] = useState<string | null>(activeModule)
  useEffect(() => { if (activeModule) setOpenModule(activeModule) }, [activeModule])

  return <>
    <MobileTopBar open={drawer.open} onOpen={() => drawer.setOpen(true)} />
    <MobileDrawerBackdrop open={drawer.open} onClose={() => drawer.setOpen(false)} />
    <aside className={sidebarAsideClass(drawer.open, collapsed)} aria-label={t('Main navigation')}>
    <div className="flex h-16 items-center justify-between border-b border-border px-3"><div className={`flex min-w-0 items-center ${showLabels ? 'md:gap-2' : ''}`}><Image src="/Logo-SVG.svg" alt={t('BrightArk')} width={150} height={40} className={`h-10 w-auto ${showLabels ? '' : 'md:hidden'}`} /></div><MobileDrawerClose onClose={() => drawer.setOpen(false)} /><button type="button" onClick={toggleCollapsed} className={`hidden h-8 w-8 shrink-0 place-items-center rounded-card text-text-muted hover:bg-bg hover:text-text md:grid ${collapsed ? 'mx-auto' : ''}`} aria-label={collapsed ? t('Expand navigation') : t('Collapse navigation')} title={collapsed ? t('Expand navigation') : t('Collapse navigation')} aria-expanded={!collapsed}><MorphIcon icon={collapsed ? PanelLeftOpen : PanelLeftClose} className="h-4 w-4" /></button></div>
    <nav className={`flex-1 overflow-y-auto p-2 ${showLabels ? 'space-y-4' : 'space-y-4 md:space-y-3'}`}>
      <SidebarGroup collapsed={collapsed}>
        <NavLink tour="overview" href="/portal/overview" label={t('Overview')} icon={LayoutDashboard} hoverIcon={LayoutGrid} active={pathname.startsWith('/portal/overview')} showLabels={showLabels} />
      </SidebarGroup>
      <SidebarGroup label={t('Orders')} tone="block" collapsed={collapsed}>
        {MODULES.map((module) => {
          const open = openModule === module.id
          return <div key={module.id} data-tour={module.id === 'idesign' ? 'aligners' : module.id === 'dental' ? 'dental' : undefined}><SidebarModule id={module.id} label={t(module.label)} icon={module.id === 'idesign' ? <ClearAlignerGlyph className="h-[18px] w-[18px] shrink-0" /> : <MorphIcon icon={module.icon} hoverIcon={module.hoverIcon} className="h-[18px] w-[18px]" />} items={module.items.map((item) => ({ ...item, label: t(item.label) }))} open={open} onToggle={() => setOpenModule(open ? null : module.id)} active={activeModule === module.id} collapsed={collapsed} isItemActive={(href) => isActive(pathname, href)} pathname={pathname} onBlock /></div>
        })}
      </SidebarGroup>
      <SidebarGroup collapsed={collapsed}>
        {financeVisible && <NavLink tour="finance" href="/portal/finance" label={t('Finance')} icon={Wallet} hoverIcon={CircleDollarSign} active={pathname.startsWith('/portal/finance')} showLabels={showLabels} />}
      </SidebarGroup>
      <SidebarGroup label={t('Learning & Support')} collapsed={collapsed}>
        <AcademyNav basePath="/portal/academy" pathname={pathname} collapsed={collapsed} />
        <NavLink href="/portal/dental-anatomy" label={t('3D Dental Anatomy')} icon={Box} hoverIcon={Boxes} active={pathname.startsWith('/portal/dental-anatomy')} showLabels={showLabels} />
        <NavLink tour="consultations" href="/portal/consultations" label={t('Book a Consultation')} icon={CalendarDays} hoverIcon={CalendarCheck} active={pathname.startsWith('/portal/consultations')} showLabels={showLabels} />
        <NavLink href="/portal/faq" label={t('FAQ')} icon={CircleHelp} hoverIcon={MessageCircleQuestion} active={pathname.startsWith('/portal/faq')} showLabels={showLabels} />
      </SidebarGroup>
      <div className={`px-1 pt-2 ${showLabels ? '' : 'md:hidden'}`}><SidebarBannerCarousel /></div>
    </nav>
    <div className="border-t border-border p-2">
      <InstallAppButton showLabels={showLabels} />
      <a href="https://www.thebrightark.com" target="_blank" rel="noreferrer" className={`flex h-10 w-full items-center justify-start gap-3 rounded-card px-3 max-md:h-11 text-xs font-medium text-text-muted hover:bg-bg hover:text-text ${showLabels ? '' : 'md:justify-center md:px-2'}`} title={t('BrightArk Website')}><MorphIcon icon={Globe2} hoverIcon={ExternalLink} className="h-4 w-4" /><span className={showLabels ? '' : 'md:hidden'}>{t('BrightArk Website')}</span></a>
      <Link href="/portal/profile" title={t('{displayName} · My Profile', { displayName })} aria-current={profileActive ? 'page' : undefined} className={`mt-1 flex w-full items-center gap-3 rounded-card px-3 py-2 transition-colors ${showLabels ? '' : 'md:justify-center md:px-2'} ${profileActive ? 'bg-primary text-white' : 'text-text hover:bg-bg'}`}><MorphIcon icon={UserCircle} hoverIcon={UserRoundCog} className="h-[18px] w-[18px] shrink-0" /><span className={`min-w-0 ${showLabels ? '' : 'md:hidden'}`}><span className="block truncate text-sm font-medium">{displayName}</span><span className={`block text-xs capitalize ${profileActive ? 'text-white/80' : 'text-text-muted'}`}>{t(role.replace('_', ' '))}</span></span></Link>
    </div>
  </aside>
    {userId && <OnboardingTour userId={userId} eligible={tourEligible} setDrawerOpen={drawer.setOpen} />}
  </>
}

function isActive(pathname: string, href: string) {
  if (href.endsWith('/idesign/orders') || href.endsWith('/occlusal-positioner/orders')) return pathname === href
  if (href === '/portal/orders') return pathname !== '/portal/orders/new' && pathname.startsWith(href)
  return pathname.startsWith(href)
}
function NavLink({ tour, href, label, icon, hoverIcon, active, showLabels, child = false, external = false }: { tour?: string; href: string; label: string; icon: IconNode; hoverIcon: IconNode; active: boolean; showLabels: boolean; child?: boolean; external?: boolean }) { return <Link data-tour={tour} href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined} title={label} className={`flex h-10 items-center justify-start gap-3 rounded-card px-3 max-md:h-11 text-sm font-medium transition-colors ${showLabels ? '' : 'md:justify-center md:px-2'} ${child ? 'text-xs' : ''} ${active ? child ? 'bg-[#f0f0f0] text-text' : 'bg-primary text-white' : 'text-text-muted hover:bg-bg hover:text-text'}`}><MorphIcon icon={icon} hoverIcon={hoverIcon} className={child ? 'h-4 w-4' : 'h-[18px] w-[18px]'} /><span className={`truncate ${showLabels ? '' : 'md:hidden'}`}>{label}</span></Link> }
