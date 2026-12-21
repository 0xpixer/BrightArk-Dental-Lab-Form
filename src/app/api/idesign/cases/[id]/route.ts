import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { isDesignerRole, isPortalRole, isSalesRole } from '@/lib/admin/roles'
import { NextResponse } from 'next/server'
import { syncCaseFinanceAssignment } from '@/lib/finance/autoCreate'
import { z } from 'zod'
import { requireSession } from '@/lib/admin/session'
import { getDb } from '@/lib/db/client'
import {
  adminUsers,
  alignerProduction,
  doctorClinics,
  idesignCaseActivities,
  idesignCases,
  idesignOrders,
  idesignTreatmentCourses,
  idesignTreatmentPlans,
  idesignTreatmentSteps,
} from '@/lib/db/schema'
import { canApproveIDesignPlans, canAssignIDesignOrders, canChangeIDesignStatus, canDeleteIDesignOrders, canDownloadIDesignCaseFiles, canEditIDesignCaseInformation, canManageIDesignPlans, canManageIDesignSchedule, canPublishIDesignPlans, canResubmitIDesignCase, canViewIDesign, iDesignStatusOptions } from '@/lib/idesign/access'
import { IDESIGN_PROGRESS_OPTIONS } from '@/lib/idesign/orders'
import { createCaseSchemaFor, IDESIGN_RETURNED_PROGRESS, IDESIGN_SUBMITTED_PROGRESS, updateIDesignCaseInformationSchema } from '@/lib/idesign/cases'
import { queueDesignerAlignerNotification } from '@/lib/idesign/designerNotifications'
import { queueCaseReturnedNotification } from '@/lib/idesign/notifications'
import { calculateAutomaticTreatmentProgress, dateInTimezone } from '@/lib/idesign/schedule'
import { adoptOrderSales, getDoctorSalesId } from '@/lib/relationships/server'
import { getAccessibleIDesignCase, recordIDesignActivity, sessionActor } from '@/lib/idesign/workflow'
import { OCCLUSAL_POSITIONER } from '@/lib/idesign/orderTypes'
import { defaultPositionerWear } from '@/lib/idesign/positioner'
import { productionToday, recordFirstBatchDelivered } from '@/lib/idesign/productionServer'

const dateValue = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)))
const updateCaseSchema = (orderType: string) => z.union([
  z.object({ latestProgress: z.enum(IDESIGN_PROGRESS_OPTIONS) }),
  z.object({ updateTime: dateValue }),
  z.object({ action: z.literal('update_case_information'), data: updateIDesignCaseInformationSchema }),
  // Resubmitting needs a complete case, exactly like a new order.
  z.object({ action: z.literal('resubmit_case'), data: createCaseSchemaFor(orderType) }),
  z.object({
    action: z.literal('assign_owners'),
    doctorAccountId: z.number().int().positive().nullable(),
    salesAccountId: z.number().int().positive().nullable(),
  }),
])

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canViewIDesign(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const caseId = Number(params.id)
  if (!Number.isInteger(caseId)) return NextResponse.json({ error: 'Invalid case' }, { status: 400 })

  const userId = Number(session!.user.id)
  const caseRow = await getAccessibleIDesignCase(caseId, userId, session!.user.role)
  if (!caseRow) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

  const db = getDb()
  const [plans, activities, courseRows, importedRows, deliveryRows] = await Promise.all([
    db.select().from(idesignTreatmentPlans).where(eq(idesignTreatmentPlans.caseId, caseId)).orderBy(desc(idesignTreatmentPlans.versionNumber)),
    db.select().from(idesignCaseActivities).where(eq(idesignCaseActivities.caseId, caseId)).orderBy(desc(idesignCaseActivities.createdAt), desc(idesignCaseActivities.id)).limit(100),
    db.select().from(idesignTreatmentCourses).where(eq(idesignTreatmentCourses.caseId, caseId)).limit(1),
    caseRow.importedOrderId ? db.select().from(idesignOrders).where(eq(idesignOrders.id, caseRow.importedOrderId)).limit(1) : Promise.resolve([]),
    caseRow.orderType === OCCLUSAL_POSITIONER ? db.select({ deliveredOn: alignerProduction.batchDeliveredOn }).from(alignerProduction).where(eq(alignerProduction.caseId, caseId)).limit(1) : Promise.resolve([]),
  ])
  const course = courseRows[0] ?? null
  const steps = course
    ? await db.select().from(idesignTreatmentSteps).where(eq(idesignTreatmentSteps.courseId, course.id)).orderBy(asc(idesignTreatmentSteps.stepNumber))
    : []
  const automaticProgress = course?.status === 'active'
    ? calculateAutomaticTreatmentProgress(steps, dateInTimezone(new Date(), course.timezone))
    : null
  const accountIds = [...new Set([
    caseRow.createdBy,
    caseRow.doctorAccountId,
    caseRow.salesAccountId,
    ...plans.flatMap((plan) => [plan.createdBy, plan.approvedBy]),
  ].filter((id): id is number => Boolean(id)))]
  const [accounts, doctorClinicRows] = await Promise.all([
    accountIds.length
      ? db.select({ id: adminUsers.id, name: adminUsers.fullName, username: adminUsers.username, clinicName: adminUsers.clinicName }).from(adminUsers).where(inArray(adminUsers.id, accountIds))
      : Promise.resolve([]),
    caseRow.doctorAccountId
      ? db.select({ name: doctorClinics.name }).from(doctorClinics).where(eq(doctorClinics.doctorId, caseRow.doctorAccountId)).orderBy(asc(doctorClinics.id)).limit(1)
      : Promise.resolve([]),
  ])
  const accountNames = new Map(accounts.map((account) => [account.id, account.name || account.username]))
  const assignedDoctor = caseRow.doctorAccountId ? accounts.find((account) => account.id === caseRow.doctorAccountId) : null
  const clinicName = assignedDoctor?.clinicName || doctorClinicRows[0]?.name || null
  const imported = importedRows[0] ?? null
  const canSeeCommercial = session!.user.role === 'superadmin' || isSalesRole(session!.user.role)

  return NextResponse.json({
    case: {
      ...caseRow,
      doctorName: caseRow.doctorAccountId ? accountNames.get(caseRow.doctorAccountId) ?? null : imported?.doctorName ?? null,
      clinicName,
      salesName: caseRow.salesAccountId ? accountNames.get(caseRow.salesAccountId) ?? null : imported?.salespersonName ?? null,
      createdByName: caseRow.createdBy ? accountNames.get(caseRow.createdBy) ?? null : null,
    },
    importedOrder: imported ? {
      category: imported.category,
      purchasedProducts: imported.purchasedProducts,
      totalSteps: imported.totalSteps,
      trackingNo: imported.trackingNo,
      deliveredDate: imported.deliveredDate,
      ...(canSeeCommercial ? {
        paymentStatus: imported.paymentStatus,
        originalCurrency: imported.originalCurrency,
        totalAmount: imported.totalAmount,
      } : {}),
    } : null,
    plans: plans.map((plan) => ({
      ...plan,
      createdByName: plan.createdBy ? accountNames.get(plan.createdBy) ?? null : null,
      approvedByName: plan.approvedBy ? accountNames.get(plan.approvedBy) ?? null : null,
    })),
    activities,
    course: course ? {
      ...course,
      currentStep: automaticProgress?.currentStage ?? course.currentStep,
      nextSuggestedChange: automaticProgress ? automaticProgress.nextSuggestedChange : course.nextSuggestedChange,
      status: automaticProgress?.status ?? course.status,
      steps: automaticProgress
        ? steps.map((step) => ({ ...step, status: automaticProgress.stageStatuses.get(step.stepNumber) ?? step.status }))
        : steps,
    } : null,
    defaultWear: caseRow.orderType === OCCLUSAL_POSITIONER ? defaultPositionerWear(caseRow.latestProgress, deliveryRows[0]?.deliveredOn, productionToday()) : null,
    permissions: {
      canManagePlans: canPublishIDesignPlans(session!.user.role),
      canUpdateStatus: iDesignStatusOptions(session!.user.role, caseRow.latestProgress).length > 0,
      statusOptions: iDesignStatusOptions(session!.user.role, caseRow.latestProgress),
      canApprovePlans: canApproveIDesignPlans(session!.user.role),
      canManageSchedule: canManageIDesignSchedule(session!.user.role),
      canViewEditablePlan: ['superadmin', 'admin', 'sales', 'sales_director', 'doctor', 'clinic_staff', 'treatment_designer'].includes(session!.user.role),
      canViewCommercial: canSeeCommercial,
      canEditCaseInformation: canEditIDesignCaseInformation(session!.user.role, caseRow.latestProgress),
      canResubmitCase: canResubmitIDesignCase(session!.user.role, caseRow.latestProgress),
      canDownloadCaseFiles: canDownloadIDesignCaseFiles(session!.user.role),
      canDeleteCase: canDeleteIDesignOrders(session!.user.role),
      showSales: session!.user.role !== 'doctor' && session!.user.role !== 'clinic_staff',
    },
  })
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canDeleteIDesignOrders(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const caseId = Number(params.id)
  if (!Number.isInteger(caseId) || caseId <= 0) return NextResponse.json({ error: 'Invalid case' }, { status: 400 })

  try {
    const db = getDb()
    const [caseRow] = await db.select({ id: idesignCases.id, importedOrderId: idesignCases.importedOrderId }).from(idesignCases).where(eq(idesignCases.id, caseId)).limit(1)
    if (!caseRow) return NextResponse.json({ error: 'Case not found' }, { status: 404 })

    if (caseRow.importedOrderId) {
      await db.delete(idesignOrders).where(eq(idesignOrders.id, caseRow.importedOrderId))
    } else {
      await db.delete(idesignCases).where(eq(idesignCases.id, caseId))
    }
    return NextResponse.json({ success: true })
  } catch (deleteError) {
    console.error('iDesign case delete failed:', deleteError)
    return NextResponse.json({ error: 'Unable to delete this order' }, { status: 500 })
  }
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requireSession()
  if (error) return error
  const role = session!.user.role
  const canManage = canManageIDesignPlans(role)
  // Treatment Plan Designers may only change the status, within the production run (checked below).
  const isDesigner = isDesignerRole(role)
  if (!canManage && !isPortalRole(role) && !isDesigner) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const caseId = Number(params.id)
  if (!Number.isInteger(caseId)) return NextResponse.json({ error: 'Invalid case' }, { status: 400 })
  const caseRow = await getAccessibleIDesignCase(caseId, Number(session!.user.id), session!.user.role)
  if (!caseRow) return NextResponse.json({ error: 'Case not found' }, { status: 404 })
  // Doctors and clinic staff can only edit or resubmit a case that is back in Entering Info.
  if (!canManage && !isDesigner && !canResubmitIDesignCase(role, caseRow.latestProgress)) {
    return NextResponse.json({ error: 'This case can no longer be edited. Refresh the page to see its current status.' }, { status: 403 })
  }

  const parsed = updateCaseSchema(caseRow.orderType).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Please check the case information and try again', details: parsed.error.flatten() }, { status: 400 })

  const isPortalAction = 'action' in parsed.data && (parsed.data.action === 'update_case_information' || parsed.data.action === 'resubmit_case')
  if (isDesigner && !('latestProgress' in parsed.data)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!canManage && !isDesigner && !isPortalAction) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  if ('action' in parsed.data && parsed.data.action === 'assign_owners') {
    if (!canAssignIDesignOrders(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    const db = getDb()
    const accountIds = [parsed.data.doctorAccountId, parsed.data.salesAccountId].filter((id): id is number => id !== null)
    const accounts = accountIds.length
      ? await db.select({ id: adminUsers.id, role: adminUsers.role, name: adminUsers.fullName, username: adminUsers.username })
        .from(adminUsers)
        .where(and(inArray(adminUsers.id, accountIds), eq(adminUsers.isActive, true)))
      : []
    const accountsById = new Map(accounts.map((account) => [account.id, account]))
    const doctor = parsed.data.doctorAccountId ? accountsById.get(parsed.data.doctorAccountId) : null
    const sales = parsed.data.salesAccountId ? accountsById.get(parsed.data.salesAccountId) : null
    if (parsed.data.doctorAccountId && doctor?.role !== 'doctor') {
      return NextResponse.json({ error: 'Choose an active Doctor account' }, { status: 400 })
    }
    if (parsed.data.salesAccountId && !isSalesRole(sales?.role)) {
      return NextResponse.json({ error: 'Choose an active Sales account' }, { status: 400 })
    }

    await db.update(idesignCases).set({
      doctorAccountId: parsed.data.doctorAccountId,
      salesAccountId: parsed.data.salesAccountId,
    }).where(eq(idesignCases.id, caseId))
    if (caseRow.importedOrderId) {
      await db.update(idesignOrders).set({
        doctorAccountId: parsed.data.doctorAccountId,
        salesAccountId: parsed.data.salesAccountId,
        assignmentUpdatedBy: Number(session!.user.id),
        assignmentUpdatedAt: new Date(),
      }).where(eq(idesignOrders.id, caseRow.importedOrderId))
    }
    await syncCaseFinanceAssignment(caseId, { doctorAccountId: parsed.data.doctorAccountId, salesAccountId: parsed.data.salesAccountId }, Number(session!.user.id))
    const doctorName = doctor ? doctor.name || doctor.username : 'Unassigned'
    const salesName = sales ? sales.name || sales.username : 'Unassigned'
    await recordIDesignActivity({
      caseId,
      eventType: 'owners_assigned',
      detail: `Order access updated — Doctor: ${doctorName}; Sales: ${salesName}`,
      ...sessionActor(session!),
    })
    // The doctor account is the source of truth: a doctor without a sales rep adopts this order's rep;
    // when the doctor already has another rep, the client offers to make this one their default.
    await adoptOrderSales(parsed.data.doctorAccountId, parsed.data.salesAccountId, Number(session!.user.id))
    const doctorSalesId = await getDoctorSalesId(parsed.data.doctorAccountId)
    const salesConflict = doctor && sales && doctorSalesId && doctorSalesId !== sales.id
      ? { doctorId: doctor.id, doctorName, salesId: sales.id, salesName, currentSalesId: doctorSalesId }
      : null
    return NextResponse.json({ success: true, salesConflict })
  }

  if ('action' in parsed.data && (parsed.data.action === 'update_case_information' || parsed.data.action === 'resubmit_case')) {
    const resubmit = parsed.data.action === 'resubmit_case'
    const allowed = resubmit ? canResubmitIDesignCase(role, caseRow.latestProgress) : canEditIDesignCaseInformation(role, caseRow.latestProgress)
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    const now = new Date()
    const db = getDb()
    // Portal writes re-check the status in the update itself, in case an admin moved the case on meanwhile.
    const updated = await db.update(idesignCases)
      .set({ ...parsed.data.data, ...(resubmit ? { latestProgress: IDESIGN_SUBMITTED_PROGRESS } : {}), updatedAt: now })
      .where(canManage ? eq(idesignCases.id, caseId) : and(eq(idesignCases.id, caseId), eq(idesignCases.latestProgress, IDESIGN_RETURNED_PROGRESS)))
      .returning()
    if (updated.length === 0) return NextResponse.json({ error: 'This case can no longer be edited. Refresh the page to see its current status.' }, { status: 409 })
    if (caseRow.importedOrderId) {
      await db.update(idesignOrders).set({
        patientName: parsed.data.data.patientName,
        ...(resubmit ? { latestProgress: IDESIGN_SUBMITTED_PROGRESS } : {}),
        sourceUpdatedOn: now.toISOString().slice(0, 10),
        updatedAt: now,
      }).where(eq(idesignOrders.id, caseRow.importedOrderId))
    }
    await recordIDesignActivity({
      caseId,
      eventType: resubmit ? 'case_resubmitted' : 'case_information_updated',
      detail: resubmit
        ? `Case information updated and resubmitted — status changed from ${IDESIGN_RETURNED_PROGRESS} to ${IDESIGN_SUBMITTED_PROGRESS}`
        : 'Case information and clinical records updated',
      ...sessionActor(session!),
    })
    if (resubmit) queueDesignerAlignerNotification('resubmitted', updated[0], { occurredAt: now })
    return NextResponse.json({ success: true })
  }

  if ('updateTime' in parsed.data) {
    const manualTime = new Date(`${parsed.data.updateTime}T00:00:00Z`)
    const db = getDb()
    await db.update(idesignCases).set({ updatedAt: manualTime }).where(eq(idesignCases.id, caseId))
    if (caseRow.importedOrderId) {
      await db.update(idesignOrders).set({ sourceUpdatedOn: parsed.data.updateTime, updatedAt: manualTime }).where(eq(idesignOrders.id, caseRow.importedOrderId))
    }
    await recordIDesignActivity({
      caseId,
      eventType: 'update_time_changed',
      detail: `Update time manually changed to ${parsed.data.updateTime}`,
      ...sessionActor(session!),
    })
    return NextResponse.json({ success: true })
  }

  if (!('latestProgress' in parsed.data)) return NextResponse.json({ error: 'Invalid case update' }, { status: 400 })
  if (parsed.data.latestProgress === caseRow.latestProgress) return NextResponse.json({ success: true })
  if (!canChangeIDesignStatus(role, caseRow.latestProgress, parsed.data.latestProgress)) {
    return NextResponse.json({ error: `You cannot change this order from ${caseRow.latestProgress} to ${parsed.data.latestProgress}` }, { status: 403 })
  }
  const now = new Date()
  await getDb().update(idesignCases).set({ latestProgress: parsed.data.latestProgress, updatedAt: now }).where(eq(idesignCases.id, caseId))
  if (caseRow.importedOrderId) {
    await getDb().update(idesignOrders).set({ latestProgress: parsed.data.latestProgress, sourceUpdatedOn: now.toISOString().slice(0, 10), updatedAt: now }).where(eq(idesignOrders.id, caseRow.importedOrderId))
  }
  await recordIDesignActivity({
    caseId,
    eventType: 'status_changed',
    detail: `Status changed from ${caseRow.latestProgress} to ${parsed.data.latestProgress}`,
    ...sessionActor(session!),
  })
  if (parsed.data.latestProgress === IDESIGN_RETURNED_PROGRESS && caseRow.latestProgress !== IDESIGN_RETURNED_PROGRESS) queueCaseReturnedNotification(caseRow, now)
  // Delivered anchors the production tracker (batch 1-10 was delivered today) and a positioner's default three-month wear.
  if (parsed.data.latestProgress === 'Delivered' && caseRow.latestProgress !== 'Delivered') await recordFirstBatchDelivered([caseId], now)
  return NextResponse.json({ success: true })
}
