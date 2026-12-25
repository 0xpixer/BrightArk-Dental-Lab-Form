import { NextResponse } from 'next/server'
import type { ZodError } from 'zod'
import { LocatorError } from './mutations'

/** Shared error handling for the staff routes. */
export async function handle(run: () => Promise<unknown>) {
  try {
    const result = await run()
    return result instanceof Response ? result : NextResponse.json(result ?? { ok: true })
  } catch (error) {
    if (error instanceof LocatorError) return NextResponse.json({ error: error.message }, { status: error.status })
    const candidate = error as { code?: string; cause?: { code?: string; constraint?: string }; message?: string }
    if (candidate?.code === '23514' || candidate?.cause?.code === '23514') return NextResponse.json({ error: 'A published listing needs recorded consent and a map pin.' }, { status: 400 })
    if (candidate?.code === '23505' || candidate?.cause?.code === '23505') return NextResponse.json({ error: 'That slug is already used by another listing.' }, { status: 409 })
    console.error('Clinic locator request failed', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Something went wrong.' }, { status: 500 })
  }
}

export function zodMessage(error: ZodError) {
  const issue = error.issues[0]
  return issue ? `${issue.path.length ? `${issue.path.join('.')}: ` : ''}${issue.message}` : 'Invalid input'
}

export async function readJson(request: Request) {
  try {
    return await request.json()
  } catch {
    throw new LocatorError('Send a JSON body.')
  }
}
