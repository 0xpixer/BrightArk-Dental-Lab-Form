'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BookOpen, CalendarCheck, CalendarDays, CircleHelp, MessageCircleQuestion, BookOpenText, BookUser, Boxes, Box, CalendarClock, Factory, CircleDollarSign, Contact, CirclePlus, Database, DatabaseZap, ExternalLink, FolderOpen, FolderClosed, GalleryHorizontal, Globe2, Images, LayoutDashboard, LayoutGrid, List, MapPin, MapPinned, ListChecks, PanelLeftClose, PanelLeftOpen, Plus, ShieldCheck, UserCircle, UserRoundCog, Users, UsersRound, Wallet, type IconNode } from 'lucide'
import { formatAdminRole } from '@/lib/admin/roles'
import { canViewCrm } from '@/lib/crm/crm'
import { canViewSalesAssets } from '@/lib/salesAssets/salesAssets'
import { canViewClinicLocator } from '@/lib/clinicLocator/locator'
import { useSidebarCollapse } from '@/hooks/useSidebarCollapse'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { AcademyNav } from '@/components/academy/AcademyNav'
import { ClearAlignerActiveIcon, ClearAlignerIcon, OcclusalPositionerActiveIcon, OcclusalPositionerIcon, ToothIcon, ToothPolishedIcon } from '@/components/ui/dentalIcons'
import { ClearAlignerGlyph } from '@/components/ui/ClearAlignerGlyph'
import { SidebarBannerCarousel } from '@/components/sidebar/SidebarBannerCarousel'
import { SidebarGroup } from '@/components/sidebar/SidebarGroup'
import { SidebarModule } from '@/components/sidebar/SidebarModule'
import { InstallAppButton } from '@/components/installApp/InstallAppButton'
import { MobileDrawerBackdrop, MobileDrawerClose, MobileTopBar, sidebarAsideClass, useMobileDrawer } from '@/components/sidebar/MobileNav'

interface AdminSidebarProps { username: string; displayName?: string | null; role: string; isConsultant?: boolean }

interface NavItem { href: string; label: string; icon: IconNode; hoverIcon: IconNode; roles?: string[]; external?: boolean }
interface NavModule { id: string; label: string; icon: IconNode; hoverIcon: IconNode; roles: string[]; items: NavItem[] }

const MODULES: NavModule[] = [
  { id: 'idesign', label: 'Clear Aligners', icon: ClearAlignerIcon, hoverIcon: ClearAlignerActiveIcon, roles: ['superadmin', 'admin', 'sales', 'sales_director', 'treatment_designer'], items: [
    { href: '/admin/idesign/orders', label: 'My Orders', icon: List, hoverIcon: ListChecks },
    { href: '/admin/idesign/orders/new', label: 'New Orders', icon: Plus, hoverIcon: CirclePlus, roles: ['superadmin', 'admin', 'sales', 'sales_director'] },
    { href: '/admin/idesign/production', label: 'Production Progress', icon: Factory, hoverIcon: CalendarClock, roles: ['superadmin', 'sales', 'sales_director'] },
  ] },
  { id: 'positioner', label: 'Occlusal Positioner', icon: OcclusalPositionerIcon, hoverIcon: OcclusalPositionerActiveIcon, roles: ['superadmin', 'admin', 'sales', 'sales_director', 'treatment_designer'], items: [
    { href: '/admin/occlusal-positioner/orders', label: 'My Orders', icon: List, hoverIcon: ListChecks },
    { href: '/admin/occlusal-positioner/orders/new', label: 'New Orders', icon: Plus, hoverIcon: CirclePlus, roles: ['superadmin', 'admin', 'sales', 'sales_director'] },
  ] },
  { id: 'dental', label: 'Dental Lab Orders', icon: ToothIcon, hoverIcon: ToothPolishedIcon, roles: ['admin', 'superadmin', 'sales', 'sales_director'], items: [
    { href: '/admin/submissions', label: 'Submissions', icon: List, hoverIcon: ListChecks },
    { href: '/admin/orders/new', label: 'New Order', icon: Plus, hoverIcon: CirclePlus },
  ] },
  { id: 'admin', label: 'Admin', icon: ShieldCheck, hoverIcon: UserRoundCog, roles: ['admin', 'superadmin'], items: [
    { href: '/admin/imported-orders', label: 'Imported Order Records', icon: Database, hoverIcon: DatabaseZap },
    { href: '/admin/accounts', label: 'Accounts', icon: Users, hoverIcon: UsersRound, roles: ['admin', 'superadmin'] },
    { href: '/admin/sidebar-banners', label: 'Sidebar Banners', icon: GalleryHorizontal, hoverIcon: Images, roles: ['admin', 'superadmin'] },
    { href: '/admin/academy/manage', label: 'Academy Articles', icon: BookOpenText, hoverIcon: BookOpen, roles: ['admin', 'superadmin'] },
  ] },
]

export function AdminSidebar({ username, displayName: name, role, isConsultant = false }: AdminSidebarProps) {
  const displayName = name?.trim() || username
  const pathname = usePathname()
  const profileActive = pathname.startsWith('/admin/profile')
  const { collapsed, toggleCollapsed } = useSidebarCollapse()
  const showLabels = !collapsed
  const drawer = useMobileDrawer(pathname)
  const activeModule = MODULES.find((module) => module.items.some((item) => (!item.roles || item.roles.includes(role)) && isActive(pathname, item.href)))?.id ?? null
  const [openModule, setOpenModule] = useState<string | null>(activeModule)

  useEffect(() => { if (activeModule) setOpenModule(activeModule) }, [activeModule])

  const visibleModules = MODULES.filter((module) => module.roles.includes(role))
  const seesDental = visibleModules.some((module) => module.id === 'dental')
  const renderModule = (module: NavModule, onBlock: boolean) => {
    const open = openModule === module.id
    return <SidebarModule
      key={module.id}
      id={module.id}
      label={module.label}
      icon={module.id === 'idesign' ? <ClearAlignerGlyph className="h-[18px] w-[18px] shrink-0" /> : <MorphIcon icon={module.icon} hoverIcon={module.hoverIcon} className="h-[18px] w-[18px]" />}
      items={module.items.filter((item) => !item.roles || item.roles.includes(role))}
      open={open}
      onToggle={() => setOpenModule(open ? null : module.id)}
      active={activeModule === module.id}
      collapsed={collapsed}
      isItemActive={(href) => isActive(pathname, href)}
      pathname={pathname}
      onBlock={onBlock}
    />
  }

  return <>
    <MobileTopBar open={drawer.open} onOpen={() => drawer.setOpen(true)} />
    <MobileDrawerBackdrop open={drawer.open} onClose={() => drawer.setOpen(false)} />
    <aside className={sidebarAsideClass(drawer.open, collapsed)} aria-label="Main navigation">
    <div className="flex h-16 items-center justify-between border-b border-border px-3">
      <div className={`flex min-w-0 items-center ${showLabels ? 'md:gap-2' : ''}`}><Image src="/Logo-SVG.svg" alt="BrightArk" width={150} height={40} className={`h-10 w-auto ${showLabels ? '' : 'md:hidden'}`} /></div><MobileDrawerClose onClose={() => drawer.setOpen(false)} />
      <button type="button" onClick={toggleCollapsed} className={`hidden h-8 w-8 shrink-0 place-items-center rounded-card text-text-muted hover:bg-bg hover:text-text md:grid ${collapsed ? 'mx-auto' : ''}`} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'} title={collapsed ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!collapsed}><MorphIcon icon={collapsed ? PanelLeftOpen : PanelLeftClose} className="h-4 w-4" /></button>
    </div>

    <nav className={`flex-1 overflow-y-auto p-2 ${showLabels ? 'space-y-4' : 'space-y-4 md:space-y-3'}`}>
      <SidebarGroup collapsed={collapsed}>
        <NavLink href="/admin/overview" label="Overview" icon={LayoutDashboard} hoverIcon={LayoutGrid} active={pathname.startsWith('/admin/overview')} showLabels={showLabels} />
      </SidebarGroup>
      <SidebarGroup label="Orders" tone="block" collapsed={collapsed}>
        {visibleModules.filter((module) => module.id !== 'admin').map((module) => renderModule(module, true))}
      </SidebarGroup>
      <SidebarGroup label="Business" collapsed={collapsed}>
        {/* Finance goes with Dental Lab Orders: roles without that module (e.g. treatment designers) do not see it. */}
        {seesDental && <NavLink href="/admin/finance" label="Finance" icon={Wallet} hoverIcon={CircleDollarSign} active={pathname.startsWith('/admin/finance')} showLabels={showLabels} />}
        {canViewCrm(role) && <NavLink href="/admin/crm" label="Sales CRM" icon={Contact} hoverIcon={BookUser} active={pathname.startsWith('/admin/crm')} showLabels={showLabels} />}
        {canViewSalesAssets(role) && <NavLink href="/admin/sales-assets" label="Sales Assets" icon={FolderClosed} hoverIcon={FolderOpen} active={pathname.startsWith('/admin/sales-assets')} showLabels={showLabels} />}
        {canViewClinicLocator(role) && <NavLink href="/admin/clinic-locator" label="Clinic Locator" icon={MapPin} hoverIcon={MapPinned} active={pathname.startsWith('/admin/clinic-locator')} showLabels={showLabels} />}
      </SidebarGroup>
      <SidebarGroup label="Learning & Support" collapsed={collapsed}>
        <AcademyNav basePath="/admin/academy" pathname={pathname} collapsed={collapsed} />
        <NavLink href="/admin/dental-anatomy" label="3D Dental Anatomy" icon={Box} hoverIcon={Boxes} active={pathname.startsWith('/admin/dental-anatomy')} showLabels={showLabels} />
        {(isConsultant || ['admin', 'superadmin', 'sales', 'sales_director'].includes(role)) && <NavLink href="/admin/consultations" label="Consultations" icon={CalendarDays} hoverIcon={CalendarCheck} active={pathname.startsWith('/admin/consultations')} showLabels={showLabels} />}
        <NavLink href="/admin/faq" label="FAQ" icon={CircleHelp} hoverIcon={MessageCircleQuestion} active={pathname.startsWith('/admin/faq')} showLabels={showLabels} />
      </SidebarGroup>
      <SidebarGroup label="Management" collapsed={collapsed}>
        {visibleModules.filter((module) => module.id === 'admin').map((module) => renderModule(module, false))}
      </SidebarGroup>
      <div className={`px-1 pt-2 ${showLabels ? '' : 'md:hidden'}`}><SidebarBannerCarousel /></div>
    </nav>

    <div className="border-t border-border p-2">
      <InstallAppButton showLabels={showLabels} />
      <a href="https://www.thebrightark.com" target="_blank" rel="noreferrer" className={`flex h-10 w-full items-center justify-start gap-3 rounded-card px-3 max-md:h-11 text-xs font-medium text-text-muted hover:bg-bg hover:text-text ${showLabels ? '' : 'md:justify-center md:px-2'}`} title="BrightArk Website"><MorphIcon icon={Globe2} hoverIcon={ExternalLink} className="h-3.5 w-3.5" /><span className={showLabels ? '' : 'md:hidden'}>BrightArk Website</span></a>
      <Link href="/admin/profile" title={`${displayName} · My Profile`} aria-current={profileActive ? 'page' : undefined} className={`mt-1 flex w-full items-center gap-3 rounded-card px-3 py-2 transition-colors ${showLabels ? '' : 'md:justify-center md:px-2'} ${profileActive ? 'bg-primary text-white' : 'text-text hover:bg-bg'}`}><MorphIcon icon={UserCircle} hoverIcon={UserRoundCog} className="h-[18px] w-[18px] shrink-0" /><span className={`min-w-0 ${showLabels ? '' : 'md:hidden'}`}><span className="block truncate text-sm font-medium">{displayName}</span><span className={`block text-xs capitalize ${profileActive ? 'text-white/80' : 'text-text-muted'}`}>{formatAdminRole(role)}</span></span></Link>
    </div>
  </aside>
  </>
}

function isActive(pathname: string, href: string) {
  if (href.endsWith('/idesign/orders') || href.endsWith('/occlusal-positioner/orders')) return pathname === href
  return pathname.startsWith(href)
}

function NavLink({ href, label, icon, hoverIcon, active, showLabels, child = false, external = false }: { href: string; label: string; icon: IconNode; hoverIcon: IconNode; active: boolean; showLabels: boolean; child?: boolean; external?: boolean }) {
  return <Link href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined} title={label} className={`flex h-10 items-center justify-start gap-3 rounded-card px-3 max-md:h-11 text-sm font-medium transition-colors ${showLabels ? '' : 'md:justify-center md:px-2'} ${child ? 'text-xs' : ''} ${active ? child ? 'bg-[#f0f0f0] text-text' : 'bg-primary text-white' : 'text-text-muted hover:bg-bg hover:text-text'}`}><MorphIcon icon={icon} hoverIcon={hoverIcon} className={child ? 'h-4 w-4' : 'h-[18px] w-[18px]'} /><span className={`truncate ${showLabels ? '' : 'md:hidden'}`}>{label}</span></Link>
}
