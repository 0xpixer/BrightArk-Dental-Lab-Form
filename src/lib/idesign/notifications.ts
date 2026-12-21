import { waitUntil } from '@vercel/functions'
import { and, eq, inArray, isNull, or } from 'drizzle-orm'
import { DESIGNER_ROLES } from '@/lib/admin/roles'
import { getDb } from '@/lib/db/client'
import { adminUsers, idesignCases, idesignNotifications } from '@/lib/db/schema'
import { caseListPath, orderTypeInfo } from '@/lib/idesign/orderTypes'
import { appLink, sendTransactionalEmail } from '@/lib/email'

// Clear aligner notifications never go to Lab Admins: they handle Dental Lab orders only.
export type IDesignNotificationAudience = 'clinical' | 'clinical_and_sales' | 'designers' | 'superadmin' | 'designers_and_superadmin'

type CaseOwner = Pick<typeof idesignCases.$inferSelect, 'id' | 'orderNo' | 'patientName' | 'doctorAccountId' | 'salesAccountId' | 'orderType'>

export async function notifyIDesignCase(caseRow: CaseOwner, event: {
  type: string
  title: string
  body: string
  dedupeKey: string
  audience: IDesignNotificationAudience
}) {
  const recipients = await recipientAccounts(caseRow, event.audience)
  if (recipients.length === 0) return 0

  const inserted = await getDb().insert(idesignNotifications).values(recipients.map((recipient) => ({
    userId: recipient.id,
    caseId: caseRow.id,
    eventType: event.type,
    title: event.title,
    body: event.body,
    dedupeKey: event.dedupeKey,
  }))).onConflictDoNothing().returning({ id: idesignNotifications.id, userId: idesignNotifications.userId })

  const insertedByUser = new Map(inserted.map((notification) => [notification.userId, notification.id]))
  await Promise.all(recipients.flatMap((recipient) => {
    const notificationId = insertedByUser.get(recipient.id)
    const email = recipient.email || (recipient.username.includes('@') ? recipient.username : null)
    if (!notificationId || !email) return []
    return [sendIDesignEmail(email, event.title, `${event.body}\n\nOrder: ${caseRow.orderNo}\nPatient: ${caseRow.patientName}`, caseRow, recipient.role)
      .then(async (sent) => {
        if (sent) await getDb().update(idesignNotifications).set({ emailSentAt: new Date() }).where(eq(idesignNotifications.id, notificationId))
      })]
  }))

  return inserted.length
}

/** Tells the doctor and their clinic staff (in-app + email) that the case needs more information. Never throws. */
export function queueCaseReturnedNotification(caseRow: CaseOwner, occurredAt: Date) {
  waitUntil(notifyIDesignCase(caseRow, {
    type: 'case_returned',
    title: `More information needed — ${caseRow.orderNo}`,
    body: `BrightArk needs more information for ${caseRow.patientName}'s ${orderTypeInfo(caseRow.orderType).name} case. Open the case, update Case Information, then click Resubmit.`,
    dedupeKey: `case-returned-${caseRow.id}-${occurredAt.getTime()}`,
    audience: 'clinical',
  }).catch((error) => { console.error(`Case returned notification failed for order ${caseRow.orderNo}:`, error) }))
}

async function recipientAccounts(caseRow: CaseOwner, audience: IDesignNotificationAudience) {
  const db = getDb()
  const clinicalIds = [caseRow.doctorAccountId].filter((id): id is number => Boolean(id))
  const conditions = []
  if (audience === 'clinical' || audience === 'clinical_and_sales') {
    if (clinicalIds.length) conditions.push(inArray(adminUsers.id, clinicalIds))
    if (caseRow.doctorAccountId) conditions.push(and(eq(adminUsers.role, 'clinic_staff'), eq(adminUsers.linkedDoctorId, caseRow.doctorAccountId)))
  }
  if (audience === 'designers' || audience === 'designers_and_superadmin') conditions.push(inArray(adminUsers.role, [...DESIGNER_ROLES]))
  if (audience === 'superadmin' || audience === 'designers_and_superadmin') conditions.push(eq(adminUsers.role, 'superadmin'))
  if (audience === 'clinical_and_sales' && caseRow.salesAccountId) conditions.push(eq(adminUsers.id, caseRow.salesAccountId))
  if (conditions.length === 0) return []

  return db.select({
    id: adminUsers.id,
    username: adminUsers.username,
    email: adminUsers.email,
    role: adminUsers.role,
  }).from(adminUsers).where(and(eq(adminUsers.isActive, true), or(...conditions)!))
}

async function sendIDesignEmail(email: string, subject: string, message: string, caseRow: CaseOwner, role: string) {
  const detailPath = `${caseListPath(role === 'doctor' || role === 'clinic_staff' ? 'portal' : 'admin', caseRow.orderType)}/${caseRow.id}`
  const link = appLink(detailPath)
  return sendTransactionalEmail({ to: email, subject, text: `${message}${link ? `\n\nOpen case: ${link}` : ''}` })
}

export async function markIDesignNotificationRead(notificationId: number, userId: number) {
  const [updated] = await getDb().update(idesignNotifications).set({ readAt: new Date() }).where(and(
    eq(idesignNotifications.id, notificationId),
    eq(idesignNotifications.userId, userId),
    isNull(idesignNotifications.readAt),
  )).returning({ id: idesignNotifications.id })
  return Boolean(updated)
}
