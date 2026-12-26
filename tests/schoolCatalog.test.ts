import assert from 'node:assert/strict'
import test from 'node:test'
import { demoTeacherAssignmentSeeds } from '../src/lib/demoTeacherAssignmentSeeds.ts'

test('school demonstration includes teacher workload across Nigerian class arms', () => {
  const assignments = demoTeacherAssignmentSeeds
  assert.equal(assignments.length, 3)
  assert.ok(assignments.some((item) => item.staffId === 'demo-staff-003' && item.classArmId === 'demo-arm-ss1b' && item.subjectId === 'demo-subject-biology'))
  assert.ok(assignments.some((item) => item.staffId === 'demo-staff-001' && item.classArmId === 'demo-arm-jss2a' && item.subjectId === 'demo-subject-mathematics'))
  assert.ok(assignments.every((item) => item.sessionId === 'demo-session'))
})
