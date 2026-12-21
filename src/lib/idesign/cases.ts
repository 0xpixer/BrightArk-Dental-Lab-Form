import { z } from 'zod'
import { CLEAR_ALIGNER, OCCLUSAL_POSITIONER, orderTypeInfo, parseOrderType, type IDesignOrderType } from './orderTypes'

export const IDESIGN_GENDERS = ['Male', 'Female', 'Other'] as const
/** Doctors and their clinic staff may edit and resubmit a case only in this status. */
export const IDESIGN_RETURNED_PROGRESS = 'Entering Info' as const
export const IDESIGN_SUBMITTED_PROGRESS = 'Lab Designing' as const
export const DENTITION_STAGES = ['Permanent Dentition', 'Mixed Dentition', 'Primary Dentition'] as const
export const MIDLINE_OPTIONS = ['Auto', 'Move left', 'Move right', 'Maintain', 'Match opposing midline'] as const
export const RELATIONSHIP_OPTIONS = [
  'Auto',
  'Maintain',
  'Improve Canine and Molar Relationship',
  'Improve Canine Relationship Only',
] as const

export const CHIEF_COMPLAINT_GROUPS = [
  {
    title: 'Problems with teeth appearance and alignment',
    options: ['Protruding teeth', 'Crowded teeth', 'Spacing between teeth', 'Unattractive teeth'],
  },
  {
    title: 'Facial aesthetics and symmetry issues',
    options: ['Maxillary protrusion', 'Mandibular protrusion', 'Left-right facial asymmetry', 'Open bite (anterior crossbite)'],
  },
  {
    title: 'Occlusal function and discomfort issues',
    options: ['Reverse bite', 'Open bite', 'Posterior tooth locking', 'Occlusal discomfort', 'Deep overbite', 'Deep overjet'],
  },
  { title: 'Issues related to missing teeth', options: ['Missing teeth'] },
  {
    title: 'Developmental issues',
    options: ['Insufficient maxillary development', 'Mandibular retrusion'],
  },
  { title: 'Other issues', options: ['Other'] },
] as const

const chiefComplaintOptions = new Set<string>(CHIEF_COMPLAINT_GROUPS.flatMap((group) => [...group.options]).filter((option) => option !== 'Other'))

export const IDESIGN_REQUIRED_FILE_SLOTS = [
  'upper-model',
  'lower-model',
  'frontal-view',
  'frontal-smile',
  'profile-view',
] as const

/** The X-ray group: optional for clear aligners, required for occlusal positioners. */
export const XRAY_FILE_SLOTS = ['panoramic-xray', 'lateral-ceph'] as const

/** Files a case of this category cannot be submitted (or resubmitted) without. */
export function requiredFileSlots(orderType: unknown): readonly IDesignFileSlot[] {
  return parseOrderType(orderType) === OCCLUSAL_POSITIONER ? [...IDESIGN_REQUIRED_FILE_SLOTS, ...XRAY_FILE_SLOTS] : IDESIGN_REQUIRED_FILE_SLOTS
}

export const IDESIGN_FILE_SLOTS = [
  ...IDESIGN_REQUIRED_FILE_SLOTS,
  'occlusion',
  'panoramic-xray',
  'lateral-ceph',
  'upper-arch',
  '45-central',
  'right-occlusal',
  'central-occlusal',
  'left-occlusal',
  'lower-arch',
  'cbct',
] as const

export type IDesignFileSlot = (typeof IDESIGN_FILE_SLOTS)[number]

export const PERMANENT_TEETH = [
  18, 17, 16, 15, 14, 13, 12, 11,
  21, 22, 23, 24, 25, 26, 27, 28,
  48, 47, 46, 45, 44, 43, 42, 41,
  31, 32, 33, 34, 35, 36, 37, 38,
] as const

export const PRIMARY_TEETH = [
  55, 54, 53, 52, 51,
  61, 62, 63, 64, 65,
  85, 84, 83, 82, 81,
  71, 72, 73, 74, 75,
] as const

const validTeeth = new Set<number>([...PERMANENT_TEETH, ...PRIMARY_TEETH])

/** Tooth chart rows as shown on screen, patient's right on the left. */
export const TOOTH_CHART_ROWS = [
  { label: 'Upper primary', right: [55, 54, 53, 52, 51], left: [61, 62, 63, 64, 65] },
  { label: 'Upper permanent', right: [18, 17, 16, 15, 14, 13, 12, 11], left: [21, 22, 23, 24, 25, 26, 27, 28] },
  { label: 'Lower permanent', right: [48, 47, 46, 45, 44, 43, 42, 41], left: [31, 32, 33, 34, 35, 36, 37, 38] },
  { label: 'Lower primary', right: [85, 84, 83, 82, 81], left: [71, 72, 73, 74, 75] },
] as const

/** A reserve-space value between two neighbouring teeth, in mm. `teeth` is in on-screen order. */
export type ReserveSpaceGap = { teeth: [number, number]; mm: number }
export const RESERVE_SPACE_MIN_MM = 0.01
export const RESERVE_SPACE_MAX_MM = 25

/** Every pair of neighbouring teeth in a chart row, in on-screen order (e.g. "55-54", "51-61"). */
export const RESERVE_SPACE_GAP_KEYS: string[] = TOOTH_CHART_ROWS.flatMap((row) => {
  const sequence = [...row.right, ...row.left]
  return sequence.slice(1).map((tooth, index) => `${sequence[index]}-${tooth}`)
})
const validGapKeys = new Set(RESERVE_SPACE_GAP_KEYS)

export function clampReserveSpaceMm(value: number) {
  if (!Number.isFinite(value) || value < RESERVE_SPACE_MIN_MM) return RESERVE_SPACE_MIN_MM
  return Math.min(RESERVE_SPACE_MAX_MM, Math.round(value * 100) / 100)
}

const reserveSpaceGaps = z.array(z.object({
  teeth: z.tuple([z.number().int(), z.number().int()]),
  mm: z.number().min(RESERVE_SPACE_MIN_MM).max(RESERVE_SPACE_MAX_MM),
}).refine((gap) => validGapKeys.has(gap.teeth.join('-')), 'Reserve space must be between neighbouring teeth'))
  .max(RESERVE_SPACE_GAP_KEYS.length)
  .refine((gaps) => new Set(gaps.map((gap) => gap.teeth.join('-'))).size === gaps.length, 'Duplicate reserve space position')
  .default([])
const toothSelection = z.array(z.number().int().refine((tooth) => validTeeth.has(tooth), 'Invalid FDI tooth number')).max(validTeeth.size).default([])

const fileReferenceSchema = z.object({
  url: z.string().url().refine((value) => value.startsWith('https://'), 'File URL must use HTTPS'),
  name: z.string().trim().min(1).max(255),
  size: z.number().int().nonnegative().max(500 * 1024 * 1024),
  type: z.string().max(120),
})

const dateSchema = z.string().refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Enter a valid date')

const fileUrlsSchema = z.record(z.array(fileReferenceSchema).max(25)).superRefine((files, context) => {
    for (const slot of Object.keys(files)) {
      if (!IDESIGN_FILE_SLOTS.includes(slot as IDesignFileSlot)) context.addIssue({ code: z.ZodIssueCode.custom, path: [slot], message: 'Unknown upload slot' })
    }
    for (const slot of ['upper-model', 'lower-model', 'occlusion'] as const) {
      if (files[slot]?.some((file) => !/\.(?:stl|ply)$/i.test(file.name))) context.addIssue({ code: z.ZodIssueCode.custom, path: [slot], message: 'Upload an STL or PLY file' })
    }
    for (const slot of ['frontal-view', 'frontal-smile', 'profile-view', 'panoramic-xray', 'lateral-ceph', 'upper-arch', '45-central', 'right-occlusal', 'central-occlusal', 'left-occlusal', 'lower-arch'] as const) {
      if (files[slot]?.some((file) => !/\.(?:jpe?g|png|webp)$/i.test(file.name))) context.addIssue({ code: z.ZodIssueCode.custom, path: [slot], message: 'Upload a JPG, PNG, or WebP image' })
    }
  })

const clinicalCaseFields = {
  fileUrls: fileUrlsSchema,
  dentitionStage: z.enum(DENTITION_STAGES).optional().nullable(),
  chiefComplaints: z.array(z.string().trim().min(1).max(200).refine(
    (value) => chiefComplaintOptions.has(value) || (value.startsWith('Other: ') && value.length > 7),
    'Invalid chief complaint',
  )).max(20).default([]),
  extractionTeeth: toothSelection,
  lockedTeeth: toothSelection,
  attachmentRestrictedTeeth: toothSelection,
  iprRestrictedTeeth: toothSelection,
  reserveSpaceTeeth: toothSelection,
  reserveSpaceGaps,
  maxillaryMidline: z.string().trim().max(80).optional().nullable(),
  mandibularMidline: z.string().trim().max(80).optional().nullable(),
  leftRelationship: z.enum(RELATIONSHIP_OPTIONS).optional().nullable(),
  rightRelationship: z.enum(RELATIONSHIP_OPTIONS).optional().nullable(),
  posteriorExpansionNotAllowed: z.object({ maxillary: z.boolean(), mandibular: z.boolean() }),
  iprNotAllowed: z.object({
    upperAnterior: z.boolean(),
    upperLeftPosterior: z.boolean(),
    upperRightPosterior: z.boolean(),
    lowerAnterior: z.boolean(),
    lowerLeftPosterior: z.boolean(),
    lowerRightPosterior: z.boolean(),
  }),
  molarDistalizationNotAllowed: z.object({ upperLeft: z.boolean(), upperRight: z.boolean(), lowerLeft: z.boolean(), lowerRight: z.boolean() }),
  remarks: z.string().trim().max(500).optional().nullable().transform((value) => value || null),
}

const buildCreateCaseSchema = (orderType: IDesignOrderType) => z.object({
  patientName: z.string().trim().min(1, 'Name is required').max(200),
  gender: z.enum(IDESIGN_GENDERS),
  dateOfBirth: dateSchema,
  ...clinicalCaseFields,
}).superRefine((value, context) => {
  for (const slot of requiredFileSlots(orderType)) {
    if (!value.fileUrls[slot]?.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['fileUrls', slot], message: 'Required file is missing' })
  }
})

export const createIDesignCaseSchema = buildCreateCaseSchema(CLEAR_ALIGNER)
const createPositionerCaseSchema = buildCreateCaseSchema(OCCLUSAL_POSITIONER)

/** Validates a complete case (new order or resubmission) with its category's required files. */
export function createCaseSchemaFor(orderType: unknown) {
  return parseOrderType(orderType) === OCCLUSAL_POSITIONER ? createPositionerCaseSchema : createIDesignCaseSchema
}

export const updateIDesignCaseInformationSchema = z.object({
  patientName: z.string().trim().min(1, 'Name is required').max(200),
  gender: z.enum(IDESIGN_GENDERS).optional().nullable(),
  dateOfBirth: dateSchema.optional().nullable(),
  ...clinicalCaseFields,
})

export type CreateIDesignCaseInput = z.infer<typeof createIDesignCaseSchema>

export function createIDesignCaseOrderNo(now = new Date(), orderType: unknown = CLEAR_ALIGNER) {
  const date = now.toISOString().slice(0, 10).replaceAll('-', '')
  return `${orderTypeInfo(orderType).orderNoPrefix}-${date}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
}
