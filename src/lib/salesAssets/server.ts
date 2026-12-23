import { asc, eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { salesAssetEntries, salesAssetGroups, salesAssetSections, type SalesAssetEntry, type SalesAssetGroup, type SalesAssetSection } from '@/lib/db/schema'
import { sanitizeArticleHtml } from '@/lib/academy/academy'
import { canManageSalesAssets, canReadSalesAssetEntry, toEntryView, type SalesAssetEntryView } from './salesAssets'

export interface SalesAssetsLibrary {
  sections: Array<Pick<SalesAssetSection, 'id' | 'title' | 'position'>>
  groups: Array<Pick<SalesAssetGroup, 'id' | 'sectionId' | 'title' | 'icon' | 'tone' | 'position'>>
  entries: SalesAssetEntryView[]
}

/** Builds the page data for a role from raw rows: readers get published entries only, never file URLs. */
export function buildSalesAssetsLibrary(role: unknown, sections: SalesAssetSection[], groups: SalesAssetGroup[], entries: SalesAssetEntry[], now = new Date()): SalesAssetsLibrary {
  const visible = entries.filter((entry) => canReadSalesAssetEntry(role, entry))
  return {
    sections: sections.map(({ id, title, position }) => ({ id, title, position })),
    groups: groups.map(({ id, sectionId, title, icon, tone, position }) => ({ id, sectionId, title, icon, tone, position })),
    entries: visible.map((entry) => toEntryView(entry, now)),
  }
}

export async function loadSalesAssetsLibrary(role: unknown): Promise<SalesAssetsLibrary> {
  const db = getDb()
  const [sections, groups, entries] = await Promise.all([
    db.select().from(salesAssetSections).orderBy(asc(salesAssetSections.position), asc(salesAssetSections.id)),
    db.select().from(salesAssetGroups).orderBy(asc(salesAssetGroups.position), asc(salesAssetGroups.id)),
    db.select().from(salesAssetEntries).orderBy(asc(salesAssetEntries.position), asc(salesAssetEntries.id)),
  ])
  return buildSalesAssetsLibrary(role, sections, groups, entries)
}

export async function loadSalesAssetEntry(id: number): Promise<SalesAssetEntry | null> {
  const [entry] = await getDb().select().from(salesAssetEntries).where(eq(salesAssetEntries.id, id)).limit(1)
  return entry ?? null
}

/** A document entry for reading, or null when the role may not see it. */
export async function loadSalesAssetDocument(id: number, role: unknown) {
  const entry = await loadSalesAssetEntry(id)
  if (!entry || !canReadSalesAssetEntry(role, entry)) return null
  return { view: toEntryView(entry), bodyHtml: sanitizeArticleHtml(entry.bodyHtml ?? ''), updatedAt: entry.updatedAt, canManage: canManageSalesAssets(role) }
}

/** True when the group (if any) belongs to the section. */
export async function validPlacement(sectionId: number, groupId: number | null): Promise<boolean> {
  const db = getDb()
  if (groupId) {
    const [group] = await db.select({ sectionId: salesAssetGroups.sectionId }).from(salesAssetGroups).where(eq(salesAssetGroups.id, groupId)).limit(1)
    return group?.sectionId === sectionId
  }
  const [section] = await db.select({ id: salesAssetSections.id }).from(salesAssetSections).where(eq(salesAssetSections.id, sectionId)).limit(1)
  return Boolean(section)
}
