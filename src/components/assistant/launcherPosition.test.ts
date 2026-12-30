import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_LAUNCHER_OFFSET, LAUNCHER_MARGIN, LAUNCHER_SIZE, clampLauncherOffset, launcherOnLeft, parseLauncherOffset } from './launcherPosition'

const phone = { width: 375, height: 700 }

test('the button always stays fully inside the window', () => {
  assert.deepEqual(clampLauncherOffset({ right: -50, bottom: -10 }, phone), { right: LAUNCHER_MARGIN, bottom: LAUNCHER_MARGIN })
  assert.deepEqual(clampLauncherOffset({ right: 2000, bottom: 2000 }, phone), { right: 375 - LAUNCHER_SIZE - LAUNCHER_MARGIN, bottom: 700 - LAUNCHER_SIZE - LAUNCHER_MARGIN })
  assert.deepEqual(clampLauncherOffset(DEFAULT_LAUNCHER_OFFSET, phone), DEFAULT_LAUNCHER_OFFSET)
})

test('saved positions are read back safely', () => {
  assert.deepEqual(parseLauncherOffset('{"right":120,"bottom":300}'), { right: 120, bottom: 300 })
  assert.equal(parseLauncherOffset('{"right":"x"}'), null)
  assert.equal(parseLauncherOffset('not json'), null)
  assert.equal(parseLauncherOffset(null), null)
})

test('the panel opens on the side the button is on', () => {
  assert.equal(launcherOnLeft({ right: 20, bottom: 20 }, 1280), false)
  assert.equal(launcherOnLeft({ right: 1180, bottom: 20 }, 1280), true)
})
