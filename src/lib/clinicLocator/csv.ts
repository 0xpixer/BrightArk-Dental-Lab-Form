/** Minimal RFC 4180 CSV for the listing export and import (quoted fields, embedded commas, quotes and newlines). */
export function toCsv(rows: (string | number | boolean | null | undefined)[][]) {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

function csvCell(value: string | number | boolean | null | undefined) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  // Spreadsheet formula injection: a leading = + - @ is made literal.
  if (/^[=+\-@]/.test(text) && !/^[-+]?\d/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i += 1 }
      else if (char === '"') quoted = false
      else cell += char
      continue
    }
    if (char === '"' && cell === '') quoted = true
    else if (char === ',') { row.push(cell); cell = '' }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += char
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''))
}

/** Hours as text, e.g. "Mon 09:00-13:00, 14:00-18:00; Sat 09:00-12:00". */
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function formatHours(hours: { day: number; open: string; close: string }[]) {
  return DAY_NAMES.map((name, day) => {
    const ranges = hours.filter((range) => range.day === day).sort((a, b) => a.open.localeCompare(b.open))
    return ranges.length ? `${name} ${ranges.map((range) => `${range.open}-${range.close}`).join(', ')}` : null
  }).filter(Boolean).join('; ')
}

export function parseHours(value: string): { day: number; open: string; close: string }[] | null {
  if (!value.trim()) return []
  const result: { day: number; open: string; close: string }[] = []
  for (const part of value.split(';')) {
    const match = part.trim().match(/^([A-Za-z]{3})\s+(.+)$/)
    if (!match) return null
    const day = DAY_NAMES.findIndex((name) => name.toLowerCase() === match[1].toLowerCase())
    if (day < 0) return null
    for (const range of match[2].split(',')) {
      const times = range.trim().match(/^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/)
      if (!times) return null
      result.push({ day, open: times[1], close: times[2] })
    }
  }
  return result
}
