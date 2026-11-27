import assert from 'node:assert/strict'
import test from 'node:test'
import { composeFullName, personNameKey, splitFullName } from './personName'
import { NAME_CASES } from './personName.cases'


test('splitFullName: title, first and last name from a stored name', () => {
  for (const [input, prefix, first, last] of NAME_CASES) {
    assert.deepEqual(splitFullName(input), { namePrefix: prefix, firstName: first, lastName: last }, input)
  }
  assert.equal(splitFullName('Jane Tan', null).namePrefix, null)
})

test('composeFullName round-trips', () => {
  assert.equal(composeFullName({ namePrefix: 'Dr', firstName: 'Mei Ling', lastName: 'Tan' }), 'Dr Mei Ling Tan')
  assert.equal(composeFullName({ namePrefix: 'Dr', firstName: null, lastName: 'Loke' }), 'Dr Loke')
  for (const [input] of NAME_CASES.slice(0, 9)) {
    const parts = splitFullName(input)
    assert.deepEqual(splitFullName(composeFullName(parts)), parts, input)
  }
})

test('personNameKey ignores the title, case, spacing, accents and punctuation', () => {
  const key = personNameKey({ fullName: 'Dr Loke' })
  assert.equal(key, 'loke')
  assert.equal(personNameKey({ firstName: null, lastName: 'LOKE' }), key)
  assert.equal(personNameKey({ firstName: 'José', lastName: "O'Neil" }), personNameKey({ fullName: 'Mr Jose  ONeil' }))
  assert.notEqual(personNameKey({ firstName: 'Andi', lastName: 'Wijaya' }), personNameKey({ firstName: 'Budi', lastName: 'Wijaya' }))
})
