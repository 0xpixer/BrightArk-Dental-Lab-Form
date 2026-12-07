/**
 * Getting-started tour preference, kept per account in this browser. "on" means the tour shows (again);
 * it turns itself off once the user closes or finishes it. New accounts start "on" until they have seen it.
 */

const key = (userId: string) => `brightark-tour-done:${userId}`
export const TOUR_EVENT = 'brightark:tour'

export function readTourPreference(userId: string, eligible: boolean): boolean {
  let stored: string | null = null
  try { stored = window.localStorage.getItem(key(userId)) } catch { /* storage blocked */ }
  // '1' is the original "seen" marker.
  if (stored === 'on') return true
  if (stored === 'off' || stored === '1') return false
  return eligible
}

/** Saves the preference and tells the tour (to start now) and the settings switch (to update). */
export function writeTourPreference(userId: string, on: boolean) {
  try { window.localStorage.setItem(key(userId), on ? 'on' : 'off') } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent(TOUR_EVENT, { detail: { on } }))
}
