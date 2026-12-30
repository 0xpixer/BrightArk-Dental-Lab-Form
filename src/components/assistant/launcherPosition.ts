/** Where the assistant's floating button sits, as its distance from the right and bottom edges of the window. */
export type LauncherOffset = { right: number; bottom: number }

export const LAUNCHER_SIZE = 64
export const LAUNCHER_MARGIN = 8
export const DEFAULT_LAUNCHER_OFFSET: LauncherOffset = { right: 20, bottom: 20 }
export const LAUNCHER_STORAGE_KEY = 'brightark-assistant-launcher-v1'
/** A press that moves less than this is a tap that opens the assistant, not a drag. */
export const DRAG_THRESHOLD = 6

/** Keeps the whole button inside the window, so a position saved on a wider screen still shows on a phone. */
export function clampLauncherOffset(offset: LauncherOffset, viewport: { width: number; height: number }): LauncherOffset {
  const max = (span: number) => Math.max(LAUNCHER_MARGIN, span - LAUNCHER_SIZE - LAUNCHER_MARGIN)
  const clamp = (value: number, span: number) => Math.round(Math.min(max(span), Math.max(LAUNCHER_MARGIN, value)))
  return { right: clamp(offset.right, viewport.width), bottom: clamp(offset.bottom, viewport.height) }
}

export function parseLauncherOffset(raw: string | null): LauncherOffset | null {
  try {
    const value = JSON.parse(raw ?? 'null') as Partial<LauncherOffset> | null
    return value && Number.isFinite(value.right) && Number.isFinite(value.bottom) ? { right: Number(value.right), bottom: Number(value.bottom) } : null
  } catch {
    return null
  }
}

/** The panel opens on the side of the window where the button is. */
export function launcherOnLeft(offset: LauncherOffset, viewportWidth: number): boolean {
  return offset.right + LAUNCHER_SIZE / 2 > viewportWidth / 2
}
