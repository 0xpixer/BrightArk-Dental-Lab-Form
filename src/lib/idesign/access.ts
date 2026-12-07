import { eq, inArray, sql, type SQL } from 'drizzle-orm'
import { idesignCases, idesignOrders } from '@/lib/db/schema'
import { isAdminRole, isDesignerRole, isPortalRole, isSalesDirectorRole, isSalesRole } from '@/lib/admin/roles'
import { IDESIGN_RETURNED_PROGRESS } from '@/lib/idesign/cases'
import { IDESIGN_PROGRESS_OPTIONS } from '@/lib/idesign/orders'
import { getOrderOwnerId } from '@/lib/portal/access'
import { getSalesScopeIds } from '@/lib/sales/access'

export async function getIDesignAccessCondition(userId: number, role: string): Promise<SQL | undefined> {
  if (role === 'superadmin' || role === 'admin' || isDesignerRole(role)) return undefined
  if (isSalesDirectorRole(role)) return inArray(idesignOrders.salesAccountId, await getSalesScopeIds(userId))
  if (isSalesRole(role)) return eq(idesignOrders.salesAccountId, userId)
  if (isPortalRole(role)) {
    const ownerId = await getOrderOwnerId(userId, role)
    return ownerId ? eq(idesignOrders.doctorAccountId, ownerId) : sql`false`
  }
  return sql`false`
}

export async function getIDesignCaseAccessCondition(userId: number, role: string): Promise<SQL | undefined> {
  if (role === 'superadmin' || role === 'admin' || isDesignerRole(role)) return undefined
  if (isSalesDirectorRole(role)) return inArray(idesignCases.salesAccountId, await getSalesScopeIds(userId))
  if (isSalesRole(role)) return eq(idesignCases.salesAccountId, userId)
  if (isPortalRole(role)) {
    const ownerId = await getOrderOwnerId(userId, role)
    return ownerId ? eq(idesignCases.doctorAccountId, ownerId) : sql`false`
  }
  return sql`false`
}

export function canViewIDesign(role: string) {
  return role === 'superadmin' || role === 'admin' || isDesignerRole(role) || isSalesRole(role) || isPortalRole(role)
}

export function canManageIDesignPlans(role: string) {
  return role === 'superadmin' || role === 'admin'
}

export function canPublishIDesignPlans(role: string) {
  return canManageIDesignPlans(role) || isDesignerRole(role)
}

export function canCreateIDesignCases(role: string) {
  return canViewIDesign(role) && !isDesignerRole(role)
}

export function canApproveIDesignPlans(role: string) {
  return role === 'superadmin' || role === 'doctor' || role === 'clinic_staff'
}

export function canManageIDesignSchedule(role: string) {
  return role === 'superadmin' || role === 'admin' || role === 'doctor' || role === 'clinic_staff'
}

/** Only a Superadmin may suspend a case, or change the status of a suspended one. */
export const IDESIGN_SUSPENDED_PROGRESS = 'Suspended'
/** The production run a Treatment Plan Designer may move a case through. */
export const DESIGNER_STATUS_TARGETS = ['In Production', 'Produced', 'Shipped'] as const
/** Where a designer may start from: an approved case going into production, or one already in the run. */
const DESIGNER_STATUS_SOURCES = ['Approved', ...DESIGNER_STATUS_TARGETS] as const

export function canChangeIDesignStatus(role: string, from: string, to: string) {
  if (role === 'superadmin') return true
  if (from === IDESIGN_SUSPENDED_PROGRESS || to === IDESIGN_SUSPENDED_PROGRESS) return false
  if (role === 'admin') return true
  if (isDesignerRole(role)) {
    return (DESIGNER_STATUS_SOURCES as readonly string[]).includes(from) && (DESIGNER_STATUS_TARGETS as readonly string[]).includes(to)
  }
  return false
}

/** Statuses the role may pick for a case now at `current`, the current one included; [] when it cannot change it. */
export function iDesignStatusOptions(role: string, current: string): string[] {
  const options = IDESIGN_PROGRESS_OPTIONS.filter((option) => option !== current && canChangeIDesignStatus(role, current, option))
  if (options.length === 0) return []
  return IDESIGN_PROGRESS_OPTIONS.filter((option) => option === current || options.includes(option))
}

export function canAssignIDesignOrders(role: string) {
  return role === 'superadmin' || role === 'admin'
}

export function canDeleteIDesignOrders(role: string) {
  return isAdminRole(role)
}

/** Admins always; the doctor and their clinic staff only while the case is back in Entering Info. */
export function canEditIDesignCaseInformation(role: string, latestProgress: string) {
  return isAdminRole(role) || canResubmitIDesignCase(role, latestProgress)
}

export function canResubmitIDesignCase(role: string, latestProgress: string) {
  return isPortalRole(role) && latestProgress === IDESIGN_RETURNED_PROGRESS
}

export function canDownloadIDesignCaseFiles(role: string) {
  return isAdminRole(role) || isDesignerRole(role)
}
