// Person names split into prefix / first name / last name (sign-up, CRM). Client-safe.

export const NAME_PREFIXES = ['Dr', 'Prof', 'Mr', 'Mrs', 'Ms', 'Miss', 'Nurse'] as const
export type NamePrefix = (typeof NAME_PREFIXES)[number]
export const DEFAULT_NAME_PREFIX: NamePrefix = 'Dr'

export interface PersonName { namePrefix: string | null; firstName: string | null; lastName: string }

const PREFIX_ALIASES: Record<string, NamePrefix> = {
  dr: 'Dr', drg: 'Dr', doctor: 'Dr', prof: 'Prof', professor: 'Prof', mr: 'Mr', mrs: 'Mrs', ms: 'Ms', miss: 'Miss', nurse: 'Nurse',
}

// Keep in step with the SQL back-fill in drizzle/0042_person_name_parts.sql.
const PREFIX_PATTERN = /^\s*(drg|dr|doctor|professor|prof|mrs|mr|ms|miss|nurse)(?:\.\s*|\s+)(.+)$/i

function clean(value: string | null | undefined) {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

/** "Prefix First Last", skipping empty parts. */
export function composeFullName(name: { namePrefix?: string | null; firstName?: string | null; lastName?: string | null }) {
  return [clean(name.namePrefix), clean(name.firstName), clean(name.lastName)].filter(Boolean).join(' ')
}

/**
 * Splits a stored full name: a leading title (Dr, drg., Prof, Mr…) becomes the prefix, the last word
 * the last name and the rest the first name. Without a title the default prefix is used.
 */
export function splitFullName(fullName: string | null | undefined, defaultPrefix: string | null = DEFAULT_NAME_PREFIX): PersonName {
  const text = clean(fullName)
  const match = PREFIX_PATTERN.exec(text)
  const prefix = match ? PREFIX_ALIASES[match[1].toLowerCase()] : defaultPrefix
  const rest = clean(match ? match[2] : text)
  const space = rest.lastIndexOf(' ')
  return {
    namePrefix: prefix,
    firstName: space > 0 ? rest.slice(0, space) : null,
    lastName: space > 0 ? rest.slice(space + 1) : rest,
  }
}

/** Key for spotting the same person twice: first + last name, case/space/punctuation-insensitive, title ignored. */
export function personNameKey(name: { firstName?: string | null; lastName?: string | null; fullName?: string | null }) {
  const parts = name.lastName || name.firstName ? [name.firstName, name.lastName] : [splitFullName(name.fullName).firstName, splitFullName(name.fullName).lastName]
  return parts.map((part) => clean(part).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N} ]/gu, '')).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
}
