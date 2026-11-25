import assert from 'node:assert/strict'
import test from 'node:test'
import { hasChatGptAdClick } from './openaiPixel'

test('detects a ChatGPT ad click cookie', () => {
  assert.equal(hasChatGptAdClick('a=1; __oppref=abc'), true)
  assert.equal(hasChatGptAdClick('a=1; __oppref='), false)
  assert.equal(hasChatGptAdClick('x__oppref=abc'), false)
  assert.equal(hasChatGptAdClick(''), false)
})
