import sanitizeHtml from 'sanitize-html'
import { z } from 'zod'

/** The two course tracks the Academy is organised into; News sits outside them. */
export const ACADEMY_COURSES = [
  { id: 'basic', title: 'Basic Courses' },
  { id: 'advanced', title: 'Advanced Courses' },
] as const
export type AcademyCourseId = (typeof ACADEMY_COURSES)[number]['id']

/**
 * Listing sections (topics), in the order the Academy page and the sidebar tree show them.
 * `course` places a topic under Basic or Advanced Courses; `navLabel` is the shorter sidebar label.
 */
export const ACADEMY_SECTIONS = [
  { id: 'clear-aligners-101', course: 'basic', title: 'Introduction to Clear Aligners', navLabel: 'Introduction', subtitle: 'How aligners work, who they suit, and their advantages' },
  { id: 'knowledge-base', course: 'basic', title: 'Using iDesign and the Order Portal', navLabel: 'Using iDesign', subtitle: 'Submit cases, approve plans and get around the portal' },
  { id: 'plan-review', course: 'basic', title: 'Checking a Treatment Plan', navLabel: 'Checking a Treatment Plan', subtitle: 'A step-by-step checklist before you approve a plan' },
  { id: 'attachment-bonding', course: 'basic', title: 'Attachments', navLabel: 'Attachments', subtitle: 'Chairside steps and tips for bonding attachments' },
  { id: 'ipr', course: 'basic', title: 'Interproximal Reduction (IPR)', navLabel: 'IPR', subtitle: 'When, how and how much to reduce' },
  { id: 'occlusal-positioner', course: 'basic', title: 'Occlusal Positioner', navLabel: 'Occlusal Positioner', subtitle: 'What the appliance does and how to submit a case' },
  { id: 'plan-modification', course: 'advanced', title: 'Modifying a Treatment Plan', navLabel: 'Modifying a Treatment Plan', subtitle: 'Edit a plan yourself in the iDesign editor' },
  { id: 'clinical-cases', course: 'advanced', title: 'Clinical Cases', navLabel: 'Clinical Cases', subtitle: 'Real cases and how BrightArk plans them' },
  { id: 'extraction', course: 'advanced', title: 'Extraction Cases (Class III)', navLabel: 'Extraction (Class III)', subtitle: 'Planning extraction cases with clear aligners' },
  { id: 'open-bite', course: 'advanced', title: 'Open Bite', navLabel: 'Open Bite', subtitle: 'Correcting open bite with clear aligners' },
  { id: 'news', course: null, title: 'BrightArk News', navLabel: 'BrightArk News', subtitle: 'Latest update' },
] as const satisfies ReadonlyArray<{ id: string; course: AcademyCourseId | null; title: string; navLabel: string; subtitle: string }>

export type AcademySectionId = (typeof ACADEMY_SECTIONS)[number]['id']
export const ACADEMY_SECTION_IDS = ACADEMY_SECTIONS.map((section) => section.id) as [AcademySectionId, ...AcademySectionId[]]

export const ACADEMY_STATUSES = ['draft', 'published'] as const
export type AcademyStatus = (typeof ACADEMY_STATUSES)[number]

/** Only admins and superadmins write Academy content; every signed-in role can read published content. */
export function canManageAcademy(role: unknown): boolean {
  return role === 'admin' || role === 'superadmin'
}

const MEDIA_URL = /^(https:\/\/|\/academy\/)/i

/**
 * Article bodies are rich text written in the admin editor (or imported from thebrightark.com) and shown to
 * every role, so only a fixed set of tags and attributes survive. Runs on every save and again on render.
 */
export function sanitizeArticleHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'h2', 'h3', 'h4', 'strong', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'hr', 'br', 'img', 'video', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'code', 'pre'],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'width', 'height'],
      video: ['src', 'poster', 'controls', 'playsinline', 'muted', 'loop'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https'], video: ['https'] },
    allowProtocolRelative: false,
    transformTags: {
      b: 'strong',
      i: 'em',
      h1: 'h2',
      a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer' } }),
    },
    exclusiveFilter: (frame) => (frame.tag === 'img' || frame.tag === 'video') && !MEDIA_URL.test(frame.attribs.src ?? ''),
  }).trim()
}

/** Plain text of an article body, for the card excerpt when none is set. */
export function articleExcerpt(html: string, max = 160): string {
  const spaced = html.replace(/<\/(p|h\d|li|td|th|blockquote|pre)>|<br\s*\/?>/gi, (tag) => `${tag} `)
  const text = sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim()
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`
}

export function slugify(value: string): string {
  return value.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
}

const optionalText = (max: number) => z.string().trim().max(max).optional().nullable().transform((value) => value || null)
const coverUrl = z.string().trim().max(1000).optional().nullable().transform((value) => value || null)
  .refine((value) => value === null || MEDIA_URL.test(value), 'The cover image must be an uploaded image.')

export const articleInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200),
  cardTitle: optionalText(200),
  slug: z.string().trim().max(80).optional().nullable(),
  section: z.enum(ACADEMY_SECTION_IDS),
  tag: optionalText(40),
  excerpt: optionalText(400),
  coverImageUrl: coverUrl,
  coverAlt: optionalText(200),
  author: optionalText(80),
  publishedOn: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date.').optional().nullable().transform((value) => value || null),
  position: z.coerce.number().int().min(0).max(9999).default(0),
  bodyHtml: z.string().max(500_000),
  status: z.enum(ACADEMY_STATUSES).default('draft'),
})

export type ArticleInput = z.infer<typeof articleInputSchema>

/** Validates an admin's article form and returns the row values to store. */
export function parseArticleInput(body: unknown): { ok: true; values: ArticleInput & { slug: string } } | { ok: false; error: string } {
  const parsed = articleInputSchema.safeParse(body)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid article.' }
  const slug = slugify(parsed.data.slug || parsed.data.title)
  if (!slug) return { ok: false, error: 'The URL slug needs at least one letter or number.' }
  // /admin/academy/manage is the editor, so no article may take that address.
  if (slug === 'manage') return { ok: false, error: 'That URL slug is reserved. Choose another.' }
  const bodyHtml = sanitizeArticleHtml(parsed.data.bodyHtml)
  if (parsed.data.status === 'published' && !articleExcerpt(bodyHtml) && !/<(img|video)\b/.test(bodyHtml)) {
    return { ok: false, error: 'Add some content before publishing.' }
  }
  return { ok: true, values: { ...parsed.data, slug, bodyHtml } }
}

export const eventInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200),
  description: optionalText(1000),
  eventDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date.'),
  location: optionalText(200),
  timeLabel: optionalText(100),
  position: z.coerce.number().int().min(0).max(9999).default(0),
  status: z.enum(ACADEMY_STATUSES).default('draft'),
})

export type EventInput = z.infer<typeof eventInputSchema>

export function parseEventInput(body: unknown): { ok: true; values: EventInput } | { ok: false; error: string } {
  const parsed = eventInputSchema.safeParse(body)
  return parsed.success ? { ok: true, values: parsed.data } : { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid event.' }
}

/** "2026-05-15" → "May 15, 2026", read as a calendar date (no time zone shift). */
export function formatAcademyDate(value: string | null): string {
  if (!value) return ''
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}
