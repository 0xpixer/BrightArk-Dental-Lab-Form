import { personNameKey } from '@/lib/personName'

// Possible duplicate doctors in the CRM, grouped by name (title, case, spacing and punctuation ignored).

export interface DuplicateCandidate {
  id: number
  firstName: string | null
  lastName: string | null
  fullName: string | null
  /** Name key a Superadmin already marked "not duplicates". */
  duplicateOkKey: string | null
}

export interface DuplicateGroup<T> { key: string; rows: T[] }

/**
 * Groups records that share a name. A group is hidden once a Superadmin marked every record in it as
 * not a duplicate for that exact name; renaming one, or a new record with the name, brings it back.
 */
export function groupCrmDuplicates<T extends DuplicateCandidate>(rows: T[]): DuplicateGroup<T>[] {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const key = personNameKey(row)
    if (!key) continue
    groups.set(key, [...(groups.get(key) ?? []), row])
  }
  return [...groups]
    .filter(([key, members]) => members.length > 1 && members.some((member) => member.duplicateOkKey !== key))
    .map(([key, members]) => ({ key, rows: members.sort((a, b) => a.id - b.id) }))
    .sort((a, b) => a.key.localeCompare(b.key))
}
