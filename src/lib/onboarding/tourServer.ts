import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { adminUsers } from '@/lib/db/schema'

/** Accounts created from this day on get the first-login tour; older accounts already know the portal. */
const TOUR_LAUNCH = new Date('2026-12-07T00:00:00Z')

export async function isTourEligible(userId: number) {
  const [account] = await getDb().select({ createdAt: adminUsers.createdAt }).from(adminUsers).where(eq(adminUsers.id, userId)).limit(1)
  return Boolean(account && account.createdAt >= TOUR_LAUNCH)
}
