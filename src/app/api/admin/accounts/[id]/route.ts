import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { and, eq, inArray } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { adminUsers, idesignOrders, salesDirectorAssignments, salesDoctorAssignments } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/admin/session'
import { isAccountRole, isSalesRole } from '@/lib/admin/roles'
import { canViewAccount, normalizeActorName } from '@/lib/admin/accountIdentity'
import { onSalesAssignmentsChanged } from '@/lib/crm/hooks'
import { composeFullName, splitFullName } from '@/lib/personName'

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } },
) {
  const { session, error } = await requireAdmin()
  if (error) return error

  const id = parseInt(params.id, 10)
  if (isNaN(id)) {
    return NextResponse.json({ error: 'Invalid account ID' }, { status: 400 })
  }

  const body = await request.json()
  const currentUserId = parseInt(session!.user.id, 10)
  const isSelf = id === currentUserId
  const canManageAccounts = session!.user.role === 'superadmin'
  const locationFields = new Set(['country', 'city'])

  if (!canManageAccounts && Object.keys(body).some((field) => !locationFields.has(field))) {
    return NextResponse.json({ error: 'Lab Admin can only update country and city' }, { status: 403 })
  }

  const db = getDb()
  const [existing] = await db.select().from(adminUsers).where(eq(adminUsers.id, id)).limit(1)

  if (!existing || !canViewAccount(session!.user.username, existing.username)) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 })
  }
  if (canManageAccounts && isSelf && Object.keys(body).some((field) => !['fullName', 'country', 'city'].includes(field))) {
    return NextResponse.json({ error: 'Use My Profile to change your own account settings' }, { status: 400 })
  }

  const updateData: Partial<typeof adminUsers.$inferInsert> = {}

  if (body.fullName !== undefined) {
    const parsedName = normalizeActorName(body.fullName)
    if (parsedName.error) return NextResponse.json({ error: parsedName.error }, { status: 400 })
    updateData.fullName = parsedName.value
    if (existing.role === 'doctor') {
      // Doctors also carry title / first / last name parts (sign-up, CRM); keep them in step.
      const parts = splitFullName(parsedName.value, existing.namePrefix ?? 'Dr')
      Object.assign(updateData, parts, { fullName: composeFullName(parts) })
    }
  }

  for (const [field, maxLength] of [['country', 100], ['city', 120]] as const) {
    if (body[field] === undefined) continue
    if (body[field] !== null && typeof body[field] !== 'string') {
      return NextResponse.json({ error: `${field === 'country' ? 'Country' : 'City'} must be text` }, { status: 400 })
    }
    const value = typeof body[field] === 'string' ? body[field].trim() : ''
    if (value.length > maxLength) {
      return NextResponse.json({ error: `${field === 'country' ? 'Country' : 'City'} must be ${maxLength} characters or fewer` }, { status: 400 })
    }
    updateData[field] = value || null
  }

  if (body.isActive !== undefined) {
    updateData.isActive = Boolean(body.isActive)
  }

  if (body.role !== undefined) {
    if (!isAccountRole(body.role)) {
      return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    }
    updateData.role = body.role
  }

  if (body.linkedDoctorId !== undefined) {
    const linkedDoctorId = body.linkedDoctorId === null || body.linkedDoctorId === '' ? null : Number(body.linkedDoctorId)
    if (linkedDoctorId !== null) {
      const [doctor] = await db.select({ id: adminUsers.id }).from(adminUsers).where(and(eq(adminUsers.id, linkedDoctorId), eq(adminUsers.role, 'doctor'))).limit(1)
      if (!doctor) return NextResponse.json({ error: 'Linked doctor not found' }, { status: 400 })
    }
    updateData.linkedDoctorId = linkedDoctorId
  }

  if (body.password) {
    if (body.password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 })
    }
    updateData.passwordHash = await bcrypt.hash(body.password, 12)
  }

  const nextRole = updateData.role ?? existing.role
  const nextIsActive = updateData.isActive ?? existing.isActive

  if (existing.role === 'superadmin' && existing.isActive && (nextRole !== 'superadmin' || !nextIsActive)) {
    const superadmins = await db
      .select({ id: adminUsers.id })
      .from(adminUsers)
      .where(and(eq(adminUsers.role, 'superadmin'), eq(adminUsers.isActive, true)))

    const activeSuperadminCount = superadmins.length
    if (activeSuperadminCount <= 1) {
      return NextResponse.json(
        { error: 'Cannot remove or deactivate the last active superadmin' },
        { status: 400 },
      )
    }
  }

  if (Object.keys(updateData).length === 0) {
    if (body.servedDoctorIds === undefined && body.assignedSalesIds === undefined) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }
  }

  let servedDoctorIds: number[] | undefined
  if (body.servedDoctorIds !== undefined) {
    if (!isSalesRole(nextRole) || !Array.isArray(body.servedDoctorIds)) {
      return NextResponse.json({ error: 'Served doctors can only be assigned to Sales or Sales Director accounts' }, { status: 400 })
    }
    const parsedServedDoctorIds = [
      ...new Set<number>(body.servedDoctorIds.map((value: unknown) => Number(value))),
    ]
    if (parsedServedDoctorIds.some((doctorId) => !Number.isInteger(doctorId) || doctorId <= 0)) {
      return NextResponse.json({ error: 'Invalid served doctor list' }, { status: 400 })
    }
    servedDoctorIds = parsedServedDoctorIds
    if (parsedServedDoctorIds.length > 0) {
      const doctors = await db.select({ id: adminUsers.id }).from(adminUsers).where(and(inArray(adminUsers.id, parsedServedDoctorIds), eq(adminUsers.role, 'doctor'), eq(adminUsers.isActive, true)))
      if (doctors.length !== parsedServedDoctorIds.length) {
        return NextResponse.json({ error: 'One or more served doctors are unavailable' }, { status: 400 })
      }
    }
  }

  let assignedSalesIds: number[] | undefined
  if (body.assignedSalesIds !== undefined) {
    if (nextRole !== 'sales_director' || !Array.isArray(body.assignedSalesIds)) {
      return NextResponse.json({ error: 'Sales accounts can only be assigned to Sales Director accounts' }, { status: 400 })
    }
    const parsedSalesIds = [...new Set<number>(body.assignedSalesIds.map((value: unknown) => Number(value)))]
    if (parsedSalesIds.some((salesId) => !Number.isInteger(salesId) || salesId <= 0 || salesId === id)) {
      return NextResponse.json({ error: 'Invalid sales list' }, { status: 400 })
    }
    if (parsedSalesIds.length > 0) {
      const salesAccounts = await db.select({ id: adminUsers.id }).from(adminUsers).where(and(inArray(adminUsers.id, parsedSalesIds), eq(adminUsers.role, 'sales')))
      if (salesAccounts.length !== parsedSalesIds.length) {
        return NextResponse.json({ error: 'One or more sales accounts are unavailable' }, { status: 400 })
      }
    }
    assignedSalesIds = parsedSalesIds
  }

  const updated = Object.keys(updateData).length > 0
    ? (await db
      .update(adminUsers)
      .set(updateData)
      .where(eq(adminUsers.id, id))
      .returning({
        id: adminUsers.id,
        username: adminUsers.username,
        fullName: adminUsers.fullName,
        country: adminUsers.country,
        city: adminUsers.city,
        role: adminUsers.role,
        linkedDoctorId: adminUsers.linkedDoctorId,
        isActive: adminUsers.isActive,
      }))[0]
    : {
      id: existing.id,
      username: existing.username,
      fullName: existing.fullName,
      country: existing.country,
      city: existing.city,
      role: existing.role,
      linkedDoctorId: existing.linkedDoctorId,
      isActive: existing.isActive,
    }

  if (!updated) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 })
  }

  let persistedServedDoctorIds: number[] = []
  if (!isSalesRole(nextRole)) {
    await db.delete(salesDoctorAssignments).where(eq(salesDoctorAssignments.salesId, id))
  } else if (servedDoctorIds !== undefined) {
    const currentAssignments = await db
      .select({ doctorId: salesDoctorAssignments.doctorId })
      .from(salesDoctorAssignments)
      .where(eq(salesDoctorAssignments.salesId, id))
    const currentDoctorIds = new Set(currentAssignments.map((assignment) => assignment.doctorId))
    const requestedDoctorIds = new Set(servedDoctorIds)
    const doctorIdsToRemove = [...currentDoctorIds].filter((doctorId) => !requestedDoctorIds.has(doctorId))
    const doctorIdsToAdd = servedDoctorIds.filter((doctorId) => !currentDoctorIds.has(doctorId))

    if (doctorIdsToRemove.length > 0) {
      await db.delete(salesDoctorAssignments).where(and(
        eq(salesDoctorAssignments.salesId, id),
        inArray(salesDoctorAssignments.doctorId, doctorIdsToRemove),
      ))
    }
    if (doctorIdsToAdd.length > 0) {
      await db.insert(salesDoctorAssignments).values(doctorIdsToAdd.map((doctorId) => ({
        salesId: id,
        doctorId,
        assignedBy: currentUserId,
      }))).onConflictDoNothing()
      // Newly served doctors land in this rep's CRM (linking any sales-added record by email).
      await onSalesAssignmentsChanged([id])
    }
  }
  if (nextRole !== 'doctor') {
    await db.delete(salesDoctorAssignments).where(eq(salesDoctorAssignments.doctorId, id))
  }
  if (nextRole !== 'sales_director') {
    await db.delete(salesDirectorAssignments).where(eq(salesDirectorAssignments.directorId, id))
  } else if (assignedSalesIds !== undefined) {
    await db.delete(salesDirectorAssignments).where(eq(salesDirectorAssignments.directorId, id))
    if (assignedSalesIds.length > 0) {
      await db.insert(salesDirectorAssignments).values(assignedSalesIds.map((salesId) => ({
        directorId: id,
        salesId,
        assignedBy: currentUserId,
      }))).onConflictDoNothing()
    }
  }
  if (nextRole !== 'sales') {
    await db.delete(salesDirectorAssignments).where(eq(salesDirectorAssignments.salesId, id))
  }
  if (isSalesRole(existing.role) && !isSalesRole(nextRole)) {
    await db.update(idesignOrders).set({ salesAccountId: null, assignmentUpdatedBy: currentUserId, assignmentUpdatedAt: new Date() }).where(eq(idesignOrders.salesAccountId, id))
  }
  if (existing.role === 'doctor' && nextRole !== 'doctor') {
    await db.update(idesignOrders).set({ doctorAccountId: null, assignmentUpdatedBy: currentUserId, assignmentUpdatedAt: new Date() }).where(eq(idesignOrders.doctorAccountId, id))
  }

  if (isSalesRole(nextRole)) {
    const persistedAssignments = await db
      .select({ doctorId: salesDoctorAssignments.doctorId })
      .from(salesDoctorAssignments)
      .where(eq(salesDoctorAssignments.salesId, id))
    persistedServedDoctorIds = persistedAssignments.map((assignment) => assignment.doctorId)
    if (servedDoctorIds !== undefined && (
      persistedServedDoctorIds.length !== servedDoctorIds.length
      || servedDoctorIds.some((doctorId) => !persistedServedDoctorIds.includes(doctorId))
    )) {
      return NextResponse.json({ error: 'The served doctor scope could not be saved. Please try again.' }, { status: 500 })
    }
  }

  return NextResponse.json({
    success: true,
    account: {
      ...updated,
      servedDoctorIds: persistedServedDoctorIds,
      assignedSalesIds: nextRole === 'sales_director'
        ? (await db.select({ salesId: salesDirectorAssignments.salesId }).from(salesDirectorAssignments).where(eq(salesDirectorAssignments.directorId, id))).map((row) => row.salesId)
        : [],
    },
    temporaryPassword: body.password ?? undefined,
  })
}
