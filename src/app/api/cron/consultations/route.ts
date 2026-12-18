import { NextRequest, NextResponse } from 'next/server'
import { ensureCredits, getConsultationRules } from '@/lib/consultations/server'
import { sendCreditExpiryReminders, sendMeetingReminders } from '@/lib/consultations/notify'

/** Every 15 minutes: credit grants and yearly reset, meeting reminders, December expiry reminders. */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const now = new Date()
  const rules = await getConsultationRules()
  await ensureCredits('all', now, rules)
  const meetings = await sendMeetingReminders(now)
  const expiry = await sendCreditExpiryReminders(rules, now)
  return NextResponse.json({ ok: true, ...meetings, ...expiry })
}
