import { and, asc, count, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm'
import { isSalesRole } from '@/lib/admin/roles'
import { NextResponse } from 'next/server'
import { createFinanceRowForCase } from '@/lib/finance/autoCreate'
import { requireSession } from '@/lib/admin/session'
import { getDb } from '@/lib/db/client'
import { adminUsers, alignerProduction, idesignCases, idesignOrders, idesignTreatmentCourses, idesignTreatmentPlans, idesignTreatmentSteps } from '@/lib/db/schema'
import { canApproveIDesignPlans, canAssignIDesignOrders, canCreateIDesignCases, canManageIDesignSchedule, canViewIDesign, getIDesignCaseAccessCondition } from '@/lib/idesign/access'
import { createIDesignCaseOrderNo, createCaseSchemaFor, IDESIGN_SUBMITTED_PROGRESS } from '@/lib/idesign/cases'
import { OCCLUSAL_POSITIONER, parseOrderType } from '@/lib/idesign/orderTypes'
import { defaultPositionerWear } from '@/lib/idesign/positioner'
import { productionToday } from '@/lib/idesign/productionServer'
import { getOrderOwnerId } from '@/lib/portal/access'
import { calculateAutomaticTreatmentProgress, dateInTimezone } from '@/lib/idesign/schedule'
import { queueAlignerLarkNotification } from '@/lib/idesign/larkAligner'
import { queueDesignerAlignerNotification } from '@/lib/idesign/designerNotifications'
import { getDoctorSalesIds, getDoctorSalesId } from '@/lib/relationships/server'
import { parseCaseListFilters } from '@/lib/overview/links'
import { caseListConditions } from '@/lib/overview/listConditions'
import { persistIDesignSubmission, recordIDesignActivity, sessionActor } from '@/lib/idesign/workflow'

export async function GET(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canViewIDesign(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { searchParams } = new URL(request.url)
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit')) || 20))
  const search = searchParams.get('search')?.trim()
  // Overview links open this list with filters in the URL (stage, dates, doctor, sales, country, category).
  const listFilters = parseCaseListFilters(searchParams)
  const orderType = parseOrderType(searchParams.get('orderType'))
  const conditions: SQL[] = [eq(idesignCases.orderType, orderType)]
  const accessCondition = await getIDesignCaseAccessCondition(Number(session!.user.id), session!.user.role)
  if (accessCondition) conditions.push(accessCondition)
  if (search) {
    const pattern = `%${search}%`
    conditions.push(or(ilike(idesignCases.orderNo, pattern), ilike(idesignCases.patientName, pattern))!)
  }
  conditions.push(...caseListConditions(listFilters))
  const where = conditions.length ? and(...conditions) : undefined
  const db = getDb()
  const canAssignOrders = canAssignIDesignOrders(session!.user.role)
  const effectiveUpdateTime = sql<Date>`coalesce(
    (select ${idesignOrders.sourceUpdatedOn}::timestamptz from ${idesignOrders} where ${idesignOrders.id} = ${idesignCases.importedOrderId}),
    ${idesignCases.updatedAt}
  )`
  const [rows, totalRows, assignableAccounts] = await Promise.all([
    db.select().from(idesignCases).where(where).orderBy(desc(effectiveUpdateTime), desc(idesignCases.id)).limit(limit).offset((page - 1) * limit),
    db.select({ count: count() }).from(idesignCases).where(where),
    canAssignOrders
      ? db.select({ id: adminUsers.id, name: adminUsers.fullName, username: adminUsers.username, role: adminUsers.role })
        .from(adminUsers)
        .where(and(inArray(adminUsers.role, ['doctor', 'sales', 'sales_director']), eq(adminUsers.isActive, true)))
        .orderBy(asc(adminUsers.fullName), asc(adminUsers.username))
      : Promise.resolve([]),
  ])
  const doctorSales = await getDoctorSalesIds(assignableAccounts.filter((account) => account.role === 'doctor').map((account) => account.id))
  const accountIds = [...new Set(rows.flatMap((row) => [row.doctorAccountId, row.salesAccountId]).filter((id): id is number => Boolean(id)))]
  const accounts = accountIds.length
    ? await db.select({ id: adminUsers.id, name: adminUsers.fullName, username: adminUsers.username }).from(adminUsers).where(inArray(adminUsers.id, accountIds))
    : []
  const accountNames = new Map(accounts.map((account) => [account.id, account.name || account.username]))
  const caseIds = rows.map((row) => row.id)
  const importedOrderIds = rows.flatMap((row) => row.importedOrderId ? [row.importedOrderId] : [])
  const [plans, courses, importedOrders, deliveries] = await Promise.all([
    caseIds.length
      ? db.select({ caseId: idesignTreatmentPlans.caseId, versionNumber: idesignTreatmentPlans.versionNumber, status: idesignTreatmentPlans.status }).from(idesignTreatmentPlans).where(inArray(idesignTreatmentPlans.caseId, caseIds)).orderBy(asc(idesignTreatmentPlans.versionNumber))
      : Promise.resolve([]),
    caseIds.length
      ? db.select({ id: idesignTreatmentCourses.id, caseId: idesignTreatmentCourses.caseId, status: idesignTreatmentCourses.status, currentStep: idesignTreatmentCourses.currentStep, totalSteps: idesignTreatmentCourses.totalSteps, timezone: idesignTreatmentCourses.timezone, startDate: idesignTreatmentCourses.startDate, finishDate: idesignTreatmentCourses.currentEstimatedFinish }).from(idesignTreatmentCourses).where(inArray(idesignTreatmentCourses.caseId, caseIds))
      : Promise.resolve([]),
    importedOrderIds.length
      ? db.select({ id: idesignOrders.id, doctorName: idesignOrders.doctorName, sourceUpdatedOn: idesignOrders.sourceUpdatedOn, totalSteps: idesignOrders.totalSteps }).from(idesignOrders).where(inArray(idesignOrders.id, importedOrderIds))
      : Promise.resolve([]),
    // A positioner without a schedule is worn from the day it was delivered.
    orderType === OCCLUSAL_POSITIONER && caseIds.length
      ? db.select({ caseId: alignerProduction.caseId, deliveredOn: alignerProduction.batchDeliveredOn }).from(alignerProduction).where(inArray(alignerProduction.caseId, caseIds))
      : Promise.resolve([]),
  ])
  const courseIds = courses.map((course) => course.id)
  const treatmentStages = courseIds.length
    ? await db.select({ courseId: idesignTreatmentSteps.courseId, stepNumber: idesignTreatmentSteps.stepNumber, suggestedStartDate: idesignTreatmentSteps.suggestedStartDate, suggestedEndDate: idesignTreatmentSteps.suggestedEndDate }).from(idesignTreatmentSteps).where(inArray(idesignTreatmentSteps.courseId, courseIds)).orderBy(asc(idesignTreatmentSteps.stepNumber))
    : []
  const currentPlans = new Map<number, { versionNumber: number; status: string }>()
  for (const plan of plans) currentPlans.set(plan.caseId, { versionNumber: plan.versionNumber, status: plan.status })
  const stagesByCourse = new Map<number, typeof treatmentStages>()
  for (const stage of treatmentStages) {
    const stages = stagesByCourse.get(stage.courseId) ?? []
    stages.push(stage)
    stagesByCourse.set(stage.courseId, stages)
  }
  const coursesByCase = new Map(courses.map((course) => {
    const automaticProgress = course.status === 'active'
      ? calculateAutomaticTreatmentProgress(stagesByCourse.get(course.id) ?? [], dateInTimezone(new Date(), course.timezone))
      : null
    return [course.caseId, {
      ...course,
      currentStep: automaticProgress?.currentStage ?? course.currentStep,
      status: automaticProgress?.status ?? course.status,
    }]
  }))
  const importedOrdersById = new Map(importedOrders.map((order) => [order.id, order]))
  const deliveredOnByCase = new Map(deliveries.map((row) => [row.caseId, row.deliveredOn]))
  const today = productionToday()
  const total = totalRows[0]?.count ?? 0

  return NextResponse.json({
    cases: rows.map((row) => {
      const importedOrder = row.importedOrderId ? importedOrdersById.get(row.importedOrderId) : null
      return {
        ...row,
        doctorName: row.doctorAccountId ? accountNames.get(row.doctorAccountId) ?? importedOrder?.doctorName ?? null : importedOrder?.doctorName ?? null,
        assignedDoctorName: row.doctorAccountId ? accountNames.get(row.doctorAccountId) ?? null : null,
        assignedSalesName: row.salesAccountId ? accountNames.get(row.salesAccountId) ?? null : null,
        updateTime: importedOrder?.sourceUpdatedOn ?? row.updatedAt,
        currentPlanVersion: currentPlans.get(row.id)?.versionNumber ?? null,
        currentPlanStatus: currentPlans.get(row.id)?.status ?? null,
        importedTotalSteps: Number(importedOrder?.totalSteps) || null,
        course: coursesByCase.get(row.id) ?? null,
        defaultWear: orderType === OCCLUSAL_POSITIONER ? defaultPositionerWear(row.latestProgress, deliveredOnByCase.get(row.id), today) : null,
      }
    }),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    // Names for the doctor / sales filter chips, from the accounts on this page (never a lookup of arbitrary ids).
    filterNames: {
      doctor: listFilters.doctorId ? accountNames.get(Number(listFilters.doctorId)) ?? null : null,
      sales: listFilters.salesId ? accountNames.get(Number(listFilters.salesId)) ?? null : null,
    },
    permissions: {
      canApprovePlans: canApproveIDesignPlans(session!.user.role),
      canAssignOrders,
      canManageRelationships: session!.user.role === 'superadmin',
      canCreateCases: canCreateIDesignCases(session!.user.role),
      canEditUpdateTime: session!.user.role === 'superadmin' || session!.user.role === 'admin',
      canManageSchedule: canManageIDesignSchedule(session!.user.role),
    },
    options: {
      assignableAccounts: assignableAccounts.map((account) => ({ id: account.id, name: account.name || account.username, role: account.role, salesId: doctorSales.get(account.id) ?? null })),
    },
  })
}

export async function POST(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canCreateIDesignCases(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json().catch(() => null)
  const orderType = parseOrderType(body?.orderType)
  const parsed = createCaseSchemaFor(orderType).safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please check the highlighted fields', details: parsed.error.flatten() }, { status: 400 })
  }

  const userId = Number(session!.user.id)
  const role = session!.user.role
  const doctorAccountId = role === 'doctor' || role === 'clinic_staff' ? await getOrderOwnerId(userId, role) : null
  if ((role === 'doctor' || role === 'clinic_staff') && !doctorAccountId) {
    return NextResponse.json({ error: 'This account is not linked to a doctor profile' }, { status: 403 })
  }

  // Orders follow the doctor account: a doctor's own order is filed under their sales rep.
  const salesAccountId = isSalesRole(role) ? userId : await getDoctorSalesId(doctorAccountId)
  const db = getDb()
  try {
    const created = await persistIDesignSubmission({
      createCase: async () => {
        const [caseRow] = await db.insert(idesignCases).values({
          orderNo: createIDesignCaseOrderNo(new Date(), orderType),
          ...parsed.data,
          orderType,
          latestProgress: IDESIGN_SUBMITTED_PROGRESS,
          createdBy: userId,
          doctorAccountId,
          salesAccountId,
        }).returning()
        return caseRow
      },
      recordActivity: (caseRow) => recordIDesignActivity({
        caseId: caseRow.id,
        eventType: 'case_submitted',
        detail: `Order submitted — status changed from Entering Info to ${IDESIGN_SUBMITTED_PROGRESS}`,
        ...sessionActor(session!),
      }),
      rollbackCase: async (caseRow) => {
        await db.delete(idesignCases).where(eq(idesignCases.id, caseRow.id))
      },
    })
    // A Finance row is pre-filled for every new case; a failure here must not lose the submitted order.
    await createFinanceRowForCase(created).catch((financeError) => { console.error('Unable to create the Finance record for iDesign case', created.id, financeError) })
    queueAlignerLarkNotification('submitted', created, request)
    queueDesignerAlignerNotification('submitted', created)
    return NextResponse.json({ case: created }, { status: 201 })
  } catch (activityError) {
    console.error('Unable to record iDesign submission activity', activityError)
    return NextResponse.json({ error: 'The order could not be submitted. Please try again.' }, { status: 500 })
  }
}

