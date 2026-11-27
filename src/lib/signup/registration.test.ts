import assert from 'node:assert/strict'
import test from 'node:test'
import { registrationSchema } from './security'

const base = { email: 'Jane@Clinic.com', password: 'password123', clinicName: 'Smile', country: 'Singapore', city: 'Singapore', turnstileToken: 't' }

test('sign-up takes title / last name / first name and composes the display name', () => {
  const parsed = registrationSchema.parse({ ...base, namePrefix: 'Dr', lastName: ' Tan ', firstName: 'Mei Ling' })
  assert.deepEqual([parsed.namePrefix, parsed.firstName, parsed.lastName, parsed.fullName], ['Dr', 'Mei Ling', 'Tan', 'Dr Mei Ling Tan'])
  assert.equal(registrationSchema.parse({ ...base, lastName: 'Loke' }).fullName, 'Dr Loke', 'title defaults to Dr; first name optional')
  assert.equal(registrationSchema.safeParse({ ...base, firstName: 'Jane' }).success, false, 'last name is required')
  assert.equal(registrationSchema.safeParse({ ...base, namePrefix: 'Sir', lastName: 'X' }).success, false)
  const legacy = registrationSchema.parse({ ...base, fullName: 'drg. Putri Lestari' })
  assert.deepEqual([legacy.namePrefix, legacy.firstName, legacy.lastName, legacy.fullName], ['Dr', 'Putri', 'Lestari', 'Dr Putri Lestari'], 'an old page still sending fullName keeps working')
})
