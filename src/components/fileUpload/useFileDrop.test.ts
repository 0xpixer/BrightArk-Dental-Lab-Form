import assert from 'node:assert/strict'
import test from 'node:test'
import { matchesAccept } from './useFileDrop'

const file = (name: string, type = '') => ({ name, type }) as File
const SCAN = '.stl,.ply,model/stl,model/ply,application/ply,application/octet-stream'
const PHOTO = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'

test('dropped files are checked against the slot accept list', () => {
  assert.equal(matchesAccept(file('Upper.STL', 'application/octet-stream'), SCAN), true)
  assert.equal(matchesAccept(file('lower.ply'), SCAN), true)
  assert.equal(matchesAccept(file('notes.pdf', 'application/pdf'), SCAN), false)
  assert.equal(matchesAccept(file('archive.bin', 'application/octet-stream'), SCAN), false)
  assert.equal(matchesAccept(file('face.HEIC', 'image/heic'), PHOTO), false)
  assert.equal(matchesAccept(file('face.jpeg', 'image/jpeg'), PHOTO), true)
  assert.equal(matchesAccept(file('anything.xyz'), 'image/*'), false)
  assert.equal(matchesAccept(file('a.png', 'image/png'), 'image/*'), true)
  assert.equal(matchesAccept(file('a.png'), undefined), true)
})
