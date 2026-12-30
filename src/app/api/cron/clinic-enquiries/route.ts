import { NextRequest, NextResponse } from 'next/server'
import { runEnquiryMaintenance } from '@/lib/clinicLocator/server'

/** Daily (GitHub Actions): reminders for enquiries still New after 2 working days, and retention deletion. */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return NextResponse.json({ ok: true, ...(await runEnquiryMaintenance()) })
}
