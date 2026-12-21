import type { Translate } from './translate'

/** Sentences the server saves in English: case history and notifications. Longer patterns first. */
export const ACTIVITY_TEMPLATES = [
  'Order submitted — status changed from {from} to {to}',
  'Case information updated and resubmitted — status changed from {from} to {to}',
  'Status changed from {from} to {to}',
  'Order access updated — Doctor: {doctor}; Sales: {sales}',
  'Update time manually changed to {date}',
  'Wear schedule started with {count} {unit}',
  'Wear schedule reset to {count} {unit} from {date}',
  'Treatment paused at {unit} {number}',
  'Treatment resumed on {date}',
  'Current editable treatment plan link updated',
  'Review completed for V{version}',
  'V{version} approved',
  'V{version} published',
  'Treatment plan V{version} is ready',
  'A new treatment plan is ready for {patient}.',
  'Treatment plan approved',
  "{patient}'s treatment plan V{version} was approved.",
  'Treatment plan review completed',
  "{patient}'s treatment plan review is ready for design follow-up.",
  'More information needed — {orderNo}',
  "BrightArk needs more information for {patient}'s {type} case. Open the case, update Case Information, then click Resubmit.",
  '{patient} is scheduled to move from {unit} {current} to {unit2} {next} tomorrow.',
]

/** Placeholders that hold a status or unit rather than a name, so they are translated too. */
const TRANSLATED_VARS = new Set(['from', 'to', 'unit', 'unit2', 'type'])

const PATTERNS = ACTIVITY_TEMPLATES.map((template) => ({
  template,
  pattern: new RegExp(`^${template.split(/\{\w+\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`, 's'),
  names: Array.from(template.matchAll(/\{(\w+)\}/g), (match) => match[1]),
}))

/** Translates a saved sentence by recognising its pattern; anything unknown is shown as saved. */
export function translateActivity(t: Translate, text: string): string {
  if (t.locale === 'en' || !text) return text
  for (const { template, pattern, names } of PATTERNS) {
    const match = pattern.exec(text)
    if (match) return t(template, Object.fromEntries(names.map((name, index) => [name, TRANSLATED_VARS.has(name) ? t(match[index + 1]) : match[index + 1]])))
  }
  return t(text)
}
