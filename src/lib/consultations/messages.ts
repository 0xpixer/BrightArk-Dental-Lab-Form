// Email, calendar (.ics) and Lark text for consultation events. Pure: no I/O.
import { topicLabel } from './rules'

export interface BookingMessageInput {
  id: number
  bookingNo: string
  startsAt: Date
  endsAt: Date
  topic: string
  meetingUrl: string | null
  doctorName: string
  clinicName: string | null
  consultantName: string
  caseLabel: string | null
}

export type BookingEvent = 'booked' | 'rescheduled' | 'cancelled' | 'reminder_24h' | 'reminder_1h'

/** e.g. "Mon, 5 Jan 2027, 10:00 (GMT+7)". */
export function formatInZone(value: Date, timeZone: string) {
  const text = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(value)
  const zone = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' }).formatToParts(value).find((part) => part.type === 'timeZoneName')?.value ?? timeZone
  return `${text} (${zone})`
}

function icsDate(value: Date) {
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function icsText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Folds lines longer than 75 octets as RFC 5545 asks. */
function foldLine(line: string) {
  const parts: string[] = []
  let rest = line
  while (rest.length > 74) { parts.push(rest.slice(0, 74)); rest = ` ${rest.slice(74)}` }
  parts.push(rest)
  return parts.join('\r\n')
}

export function buildIcs(booking: BookingMessageInput, options: { cancelled?: boolean; sequence?: number; now?: Date; link?: string | null } = {}) {
  const description = [
    `Topic: ${topicLabel(booking.topic)}`,
    booking.caseLabel ? `Case: ${booking.caseLabel}` : null,
    booking.meetingUrl ? `Join: ${booking.meetingUrl}` : null,
    options.link ? `Details: ${options.link}` : null,
  ].filter(Boolean).join('\n')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BrightArk//Consultations//EN',
    'CALSCALE:GREGORIAN',
    `METHOD:${options.cancelled ? 'CANCEL' : 'PUBLISH'}`,
    'BEGIN:VEVENT',
    `UID:consultation-${booking.id}@brightark`,
    `SEQUENCE:${options.sequence ?? 0}`,
    `DTSTAMP:${icsDate(options.now ?? new Date())}`,
    `DTSTART:${icsDate(booking.startsAt)}`,
    `DTEND:${icsDate(booking.endsAt)}`,
    `SUMMARY:${icsText(`BrightArk consultation with ${booking.consultantName}`)}`,
    `DESCRIPTION:${icsText(description)}`,
    ...(booking.meetingUrl ? [`LOCATION:${icsText(booking.meetingUrl)}`, `URL:${icsText(booking.meetingUrl)}`] : []),
    `STATUS:${options.cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

export type Recipient = 'doctor' | 'consultant' | 'sales'

const SUBJECTS: Record<BookingEvent, string> = {
  booked: 'Consultation booked',
  rescheduled: 'Consultation rescheduled',
  cancelled: 'Consultation cancelled',
  reminder_24h: 'Reminder: consultation tomorrow',
  reminder_1h: 'Reminder: consultation starts in 1 hour',
}

export function bookingEmail(event: BookingEvent, recipient: Recipient, booking: BookingMessageInput, context: {
  timeZone: string
  link: string | null
  previousStartsAt?: Date | null
  refunded?: boolean
  cancelledByLab?: boolean
}) {
  const when = formatInZone(booking.startsAt, context.timeZone)
  const subject = `${SUBJECTS[event]}: ${booking.doctorName} × ${booking.consultantName} — ${when}`
  const intro: Record<BookingEvent, string> = {
    booked: recipient === 'doctor' ? `Your 1-on-1 consultation with ${booking.consultantName} is confirmed.` : `${booking.doctorName} booked a 1-on-1 consultation with ${booking.consultantName}.`,
    rescheduled: `The consultation between ${booking.doctorName} and ${booking.consultantName} has moved to a new time.`,
    cancelled: `The consultation between ${booking.doctorName} and ${booking.consultantName} has been cancelled.`,
    reminder_24h: `Reminder: the consultation between ${booking.doctorName} and ${booking.consultantName} is in about 24 hours.`,
    reminder_1h: `Reminder: the consultation between ${booking.doctorName} and ${booking.consultantName} starts in about 1 hour.`,
  }
  const lines = [
    intro[event],
    '',
    `When: ${when}`,
    ...(context.previousStartsAt ? [`Previously: ${formatInZone(context.previousStartsAt, context.timeZone)}`] : []),
    `Topic: ${topicLabel(booking.topic)}`,
    ...(booking.caseLabel ? [`Case: ${booking.caseLabel}`] : []),
    `Doctor: ${booking.doctorName}${booking.clinicName ? ` (${booking.clinicName})` : ''}`,
    `Language: English`,
    ...(event !== 'cancelled' ? [`Meeting link: ${booking.meetingUrl ?? 'The link will be shared before the meeting.'}`] : []),
    ...(event === 'cancelled' && recipient === 'doctor' ? [context.refunded ? 'Your consultation credit has been returned.' : 'This cancellation was less than 12 hours before the start, so the credit was not returned.'] : []),
    ...(recipient === 'sales' && event !== 'cancelled' ? ['', 'You are welcome to join this meeting with the doctor — attendance is optional.'] : []),
    ...(context.link ? ['', `View: ${context.link}`] : []),
    '',
    `Booking: ${booking.bookingNo}`,
    'BrightArk',
  ]
  return { subject, text: lines.join('\n') }
}

export function bookingLarkText(event: 'booked' | 'rescheduled' | 'cancelled', booking: BookingMessageInput, link: string | null, previousStartsAt?: Date | null) {
  const title = { booked: 'New consultation booked', rescheduled: 'Consultation rescheduled', cancelled: 'Consultation cancelled' }[event]
  return [
    title,
    `Doctor: ${booking.doctorName}${booking.clinicName ? ` (${booking.clinicName})` : ''}`,
    `With: ${booking.consultantName}`,
    `Time: ${formatInZone(booking.startsAt, 'Asia/Shanghai')}`,
    ...(previousStartsAt ? [`Was: ${formatInZone(previousStartsAt, 'Asia/Shanghai')}`] : []),
    `Topic: ${topicLabel(booking.topic)}`,
    ...(booking.caseLabel ? [`Case: ${booking.caseLabel}`] : []),
    `Booking: ${booking.bookingNo}`,
    ...(link ? [`View: ${link}`] : []),
  ].join('\n')
}

export function creditExpiryEmail(input: { doctorName: string; balance: number; expiresOn: string; daysLeft: number; link: string | null }) {
  const plural = input.balance === 1 ? 'credit' : 'credits'
  return {
    subject: `Your ${input.balance} consultation ${plural} expire on ${input.expiresOn}`,
    text: [
      `Dear ${input.doctorName},`,
      '',
      `You have ${input.balance} unused 1-on-1 consultation ${plural} with BrightArk's clinical consultant.`,
      `Unused credits expire at the end of the year (${input.expiresOn}, about ${input.daysLeft} days from now).`,
      'Book a 30-minute session before then so they are not lost — you can also book a date in January now.',
      ...(input.link ? ['', `Book now: ${input.link}`] : []),
      '',
      'BrightArk',
    ].join('\n'),
  }
}
