import assert from 'node:assert/strict'
import test from 'node:test'
import { groupCrmDuplicates } from './duplicates'

const row = (id: number, fullName: string, duplicateOkKey: string | null = null) => ({ id, fullName, firstName: null, lastName: null, duplicateOkKey })

test('records sharing a doctor name are grouped; singles and confirmed groups are not', () => {
  const groups = groupCrmDuplicates([row(1, 'Dr Loke'), row(2, 'dr.  LOKE'), row(3, 'Dr Pua'), row(4, 'Dr Andi Wijaya'), row(5, 'Mr Pua')])
  assert.deepEqual(groups.map((group) => [group.key, group.rows.map((member) => member.id)]), [['loke', [1, 2]], ['pua', [3, 5]]])
  assert.deepEqual(groupCrmDuplicates([row(1, 'Dr Loke', 'loke'), row(2, 'Dr Loke', 'loke')]), [], 'marked as different doctors')
  assert.equal(groupCrmDuplicates([row(1, 'Dr Loke', 'loke'), row(2, 'Dr Loke', 'loke'), row(3, 'Dr Loke')]).length, 1, 'a new record brings the group back')
})
