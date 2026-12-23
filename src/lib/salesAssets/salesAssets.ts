import { z } from 'zod'
import { sanitizeArticleHtml, articleExcerpt } from '@/lib/academy/academy'
import type { SalesAssetEntry, SalesAssetFile } from '@/lib/db/schema'

// Client-safe Sales Assets rules (no database imports), shared by the API, the pages and the tests.

export const SALES_ASSET_KINDS = ['file', 'link', 'doc'] as const
export type SalesAssetKind = (typeof SALES_ASSET_KINDS)[number]
export const SALES_ASSET_STATUSES = ['draft', 'published'] as const
export type SalesAssetStatus = (typeof SALES_ASSET_STATUSES)[number]
export const SALES_ASSET_TONES = ['neutral', 'highlight'] as const
export type SalesAssetTone = (typeof SALES_ASSET_TONES)[number]

/** Blob folder for Sales Assets uploads. Entries may only point at files in it. */
export const SALES_ASSET_UPLOAD_PREFIX = 'sales-assets/'
/** How long a newly published entry carries the "New" badge. */
export const NEW_BADGE_DAYS = 14

const MANAGER_ROLES = ['admin', 'superadmin'] as const
const READER_ROLES = [...MANAGER_ROLES, 'sales', 'sales_director'] as const

/** Admins and superadmins write Sales Assets. */
export function canManageSalesAssets(role: unknown): boolean {
  return typeof role === 'string' && (MANAGER_ROLES as readonly string[]).includes(role)
}

/** Admins, superadmins, sales and sales directors read Sales Assets. Doctors, clinic staff and designers never do. */
export function canViewSalesAssets(role: unknown): boolean {
  return typeof role === 'string' && (READER_ROLES as readonly string[]).includes(role)
}

/** Readers see published entries; managers also see drafts. */
export function canReadSalesAssetEntry(role: unknown, entry: Pick<SalesAssetEntry, 'status'>): boolean {
  if (canManageSalesAssets(role)) return true
  return canViewSalesAssets(role) && entry.status === 'published'
}

export type SalesAssetFileSlot = 'primary' | 'secondary'

/** The stored file behind an entry's download link, if the role may have it. */
export function resolveSalesAssetFile(role: unknown, entry: Pick<SalesAssetEntry, 'status' | 'kind' | 'file' | 'secondaryFile'>, slot: SalesAssetFileSlot): SalesAssetFile | null {
  if (!canReadSalesAssetEntry(role, entry)) return null
  const file = slot === 'secondary' ? entry.secondaryFile : entry.kind === 'file' ? entry.file : null
  return file && isSalesAssetPathname(file.pathname) ? file : null
}

export function isSalesAssetPathname(pathname: unknown): pathname is string {
  return typeof pathname === 'string' && pathname.startsWith(SALES_ASSET_UPLOAD_PREFIX) && !pathname.includes('..')
}

export function isNewSalesAsset(entry: Pick<SalesAssetEntry, 'newUntil'>, now = new Date()): boolean {
  return Boolean(entry.newUntil && new Date(entry.newUntil).getTime() > now.getTime())
}

/** Download URL for an entry's file. The browser never sees the Blob URL. */
export function salesAssetFileHref(entryId: number, slot: SalesAssetFileSlot = 'primary', download = false): string {
  const query = new URLSearchParams()
  if (slot === 'secondary') query.set('slot', 'secondary')
  if (download) query.set('download', '1')
  const suffix = query.toString()
  return `/api/sales-assets/files/${entryId}${suffix ? `?${suffix}` : ''}`
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`
}

const optionalText = (max: number) => z.string().trim().max(max).optional().nullable().transform((value) => value || null)
const httpsUrl = z.string().trim().max(2000).optional().nullable().transform((value) => value || null)
  .refine((value) => value === null || /^https?:\/\/[^\s]+$/i.test(value), 'Links must start with https:// or http://.')

const fileSchema = z.object({
  pathname: z.string().refine(isSalesAssetPathname, 'Upload the file again.'),
  url: z.string().url().refine((value) => /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//.test(value), 'Upload the file again.'),
  name: z.string().trim().min(1).max(300),
  size: z.coerce.number().int().min(0),
  contentType: z.string().trim().max(200).default('application/octet-stream'),
  access: z.enum(['private', 'public']),
}).nullable().optional().transform((value) => value ?? null)

export const sectionInputSchema = z.object({ title: z.string().trim().min(1, 'Title is required.').max(120) })

const groupFields = z.object({
  /** May be empty when the emoji alone labels the box (e.g. the ✔️ trackers box in the old wiki). */
  title: z.string().trim().max(160).default(''),
  icon: optionalText(16),
  tone: z.enum(SALES_ASSET_TONES).default('neutral'),
})
const groupLabelled = (group: { title: string; icon: string | null }) => Boolean(group.title || group.icon)
const GROUP_LABEL_ERROR = 'Give the group a title or an emoji.'

export const groupUpdateSchema = groupFields.refine(groupLabelled, GROUP_LABEL_ERROR)
export const groupInputSchema = groupFields.extend({ sectionId: z.coerce.number().int().positive() }).refine(groupLabelled, GROUP_LABEL_ERROR)

export const entryInputSchema = z.object({
  sectionId: z.coerce.number().int().positive(),
  groupId: z.coerce.number().int().positive().optional().nullable().transform((value) => value ?? null),
  kind: z.enum(SALES_ASSET_KINDS),
  title: z.string().trim().min(1, 'Title is required.').max(200),
  note: optionalText(200),
  linkUrl: httpsUrl,
  file: fileSchema,
  bodyHtml: z.string().max(500_000).optional().nullable().transform((value) => value ?? null),
  secondaryLabel: optionalText(80),
  secondaryUrl: httpsUrl,
  secondaryFile: fileSchema,
  country: optionalText(80),
  important: z.boolean().default(false),
  expired: z.boolean().default(false),
  markNew: z.boolean().default(false),
  status: z.enum(SALES_ASSET_STATUSES).default('draft'),
})

export type EntryInput = z.infer<typeof entryInputSchema>
type EntryValues = Omit<EntryInput, 'markNew'>

/** Validates the entry form and returns the row values, keeping only the fields of the chosen kind. */
export function parseEntryInput(body: unknown): { ok: true; values: EntryValues; markNew: boolean } | { ok: false; error: string } {
  const parsed = entryInputSchema.safeParse(body)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid entry.' }
  const { markNew, ...data } = parsed.data
  const values: EntryValues = {
    ...data,
    linkUrl: data.kind === 'link' ? data.linkUrl : null,
    file: data.kind === 'file' ? data.file : null,
    bodyHtml: data.kind === 'doc' ? sanitizeArticleHtml(data.bodyHtml ?? '') : null,
  }
  if (values.secondaryFile && values.secondaryUrl) return { ok: false, error: 'The second link is either a URL or a file, not both.' }
  if (!values.secondaryFile && !values.secondaryUrl) values.secondaryLabel = null
  else if (!values.secondaryLabel) return { ok: false, error: 'Give the second link a label.' }
  if (data.status === 'published') {
    if (values.kind === 'link' && !values.linkUrl) return { ok: false, error: 'Add the link before publishing.' }
    if (values.kind === 'file' && !values.file) return { ok: false, error: 'Upload the file before publishing.' }
    if (values.kind === 'doc' && !articleExcerpt(values.bodyHtml ?? '') && !/<(img|video)\b/.test(values.bodyHtml ?? '')) return { ok: false, error: 'Write the document before publishing.' }
  }
  return { ok: true, values, markNew }
}

/**
 * Publish date and "New" badge for a save. First publish stamps publishedAt and shows the badge for
 * NEW_BADGE_DAYS; afterwards the editor's "Show as new" box keeps, restarts or clears it.
 */
export function publishStamps(
  previous: Pick<SalesAssetEntry, 'publishedAt' | 'newUntil'> | null,
  status: SalesAssetStatus,
  markNew: boolean,
  now = new Date(),
): { publishedAt: Date | null; newUntil: Date | null } {
  const fresh = new Date(now.getTime() + NEW_BADGE_DAYS * 24 * 60 * 60 * 1000)
  const publishedAt = previous?.publishedAt ?? (status === 'published' ? now : null)
  const firstPublish = status === 'published' && !previous?.publishedAt
  if (firstPublish) return { publishedAt, newUntil: fresh }
  if (!markNew) return { publishedAt, newUntil: null }
  const stillNew = previous ? isNewSalesAsset(previous, now) : false
  return { publishedAt, newUntil: stillNew ? previous!.newUntil : fresh }
}

/** An entry as the browser gets it: no Blob URLs or pathnames. */
export interface SalesAssetEntryView {
  id: number
  sectionId: number
  groupId: number | null
  kind: SalesAssetKind
  title: string
  note: string | null
  linkUrl: string | null
  file: { name: string; size: number; contentType: string } | null
  hasBody: boolean
  secondaryLabel: string | null
  secondaryUrl: string | null
  secondaryFile: { name: string; size: number; contentType: string } | null
  country: string | null
  important: boolean
  expired: boolean
  isNew: boolean
  status: SalesAssetStatus
  position: number
}

const fileView = (file: SalesAssetFile | null) => file ? { name: file.name, size: file.size, contentType: file.contentType } : null

export function toEntryView(entry: SalesAssetEntry, now = new Date()): SalesAssetEntryView {
  return {
    id: entry.id, sectionId: entry.sectionId, groupId: entry.groupId, kind: entry.kind as SalesAssetKind,
    title: entry.title, note: entry.note, linkUrl: entry.linkUrl, file: fileView(entry.file),
    hasBody: Boolean(entry.bodyHtml), secondaryLabel: entry.secondaryLabel, secondaryUrl: entry.secondaryUrl,
    secondaryFile: fileView(entry.secondaryFile), country: entry.country, important: entry.important,
    expired: entry.expired, isNew: isNewSalesAsset(entry, now), status: entry.status as SalesAssetStatus, position: entry.position,
  }
}

/** The editor form for a stored entry (server side: includes file metadata). */
export function entryToInput(entry: SalesAssetEntry): EntryInput {
  return {
    sectionId: entry.sectionId, groupId: entry.groupId, kind: entry.kind as SalesAssetKind, title: entry.title, note: entry.note,
    linkUrl: entry.linkUrl, file: entry.file, bodyHtml: entry.bodyHtml, secondaryLabel: entry.secondaryLabel,
    secondaryUrl: entry.secondaryUrl, secondaryFile: entry.secondaryFile, country: entry.country, important: entry.important,
    expired: entry.expired, markNew: isNewSalesAsset(entry), status: entry.status as SalesAssetStatus,
  }
}

const QUICK_KEYS = ['status', 'expired', 'important'] as const

/** A body that only flips status, expired or important (the list's one-click buttons). */
export function quickEntryChange(body: Record<string, unknown>): Partial<Pick<EntryInput, (typeof QUICK_KEYS)[number]>> | null {
  const keys = Object.keys(body)
  if (keys.length === 0 || !keys.every((key) => (QUICK_KEYS as readonly string[]).includes(key))) return null
  const change: Partial<Pick<EntryInput, (typeof QUICK_KEYS)[number]>> = {}
  if ('status' in body) {
    if (!SALES_ASSET_STATUSES.includes(body.status as SalesAssetStatus)) return null
    change.status = body.status as SalesAssetStatus
  }
  for (const key of ['expired', 'important'] as const) {
    if (key in body) {
      if (typeof body[key] !== 'boolean') return null
      change[key] = body[key] as boolean
    }
  }
  return change
}

/** Files a save stops using, to delete from storage. */
export function replacedFiles(previous: Pick<SalesAssetEntry, 'file' | 'secondaryFile'>, next: Pick<SalesAssetEntry, 'file' | 'secondaryFile'>): SalesAssetFile[] {
  const kept = new Set([next.file?.pathname, next.secondaryFile?.pathname].filter(Boolean))
  return [previous.file, previous.secondaryFile].filter((file): file is SalesAssetFile => Boolean(file && !kept.has(file.pathname)))
}

const INLINE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'audio/mpeg', 'text/plain']

/** Response headers for a file download. Only safe types open in the browser; everything else (SVG, HTML, Office) downloads. */
export function salesAssetDownloadHeaders(file: Pick<SalesAssetFile, 'name' | 'contentType' | 'size'>, download: boolean): Record<string, string> {
  const contentType = file.contentType || 'application/octet-stream'
  const inline = !download && INLINE_TYPES.includes(contentType)
  const asciiName = file.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
  return {
    'Content-Type': inline ? contentType : 'application/octet-stream',
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'",
    ...(file.size > 0 ? { 'Content-Length': String(file.size) } : {}),
  }
}
