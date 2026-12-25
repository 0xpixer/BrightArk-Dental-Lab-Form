import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { and, count, eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { clinicEnquiries } from '@/lib/db/schema'
import { enquiryScopeSql, getClinicAccess } from './server'

/** Server pages under /admin/clinic-locator: admins and sales. */
export async function requireClinicLocatorPage() {
  const session = await auth()
  if (!session?.user) redirect('/admin/login')
  const access = await getClinicAccess(Number(session.user.id), session.user.role)
  if (!access) redirect('/admin/overview')
  return access
}

export async function countNewEnquiries(access: NonNullable<Awaited<ReturnType<typeof getClinicAccess>>>) {
  const [row] = await getDb().select({ value: count() }).from(clinicEnquiries).where(and(eq(clinicEnquiries.status, 'new'), enquiryScopeSql(access)))
  return Number(row?.value ?? 0)
}

export type Serialized<T> = T extends Date ? string : T extends (infer U)[] ? Serialized<U>[] : T extends object ? { [K in keyof T]: Serialized<T[K]> } : T

/** Dates to ISO strings for client components. */
export function serialize<T>(value: T): Serialized<T> {
  return JSON.parse(JSON.stringify(value)) as Serialized<T>
}
