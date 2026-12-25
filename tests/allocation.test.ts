import assert from 'node:assert/strict'
import test from 'node:test'
import { allocationLanes, isAllocationLaneAllowed, subjectsForPathway, type SubjectAllocation } from '../src/lib/allocation.ts'

const allocations: SubjectAllocation[] = [
  { id: 'common', schoolId: 'school-a', classId: 'ss1', subjectId: 'english', pathway: null, isRequired: true },
  { id: 'science', schoolId: 'school-a', classId: 'ss1', subjectId: 'biology', pathway: 'science', isRequired: true },
  { id: 'arts', schoolId: 'school-a', classId: 'ss1', subjectId: 'literature', pathway: 'arts', isRequired: false },
]

test('junior classes allocate common subjects while senior classes configure pathway lanes', () => {
  assert.deepEqual(allocationLanes('JSS2'), [null])
  assert.deepEqual(allocationLanes('SS1'), [null, 'science', 'arts'])
  assert.equal(isAllocationLaneAllowed('JSS3', 'science'), false)
  assert.equal(isAllocationLaneAllowed('SS3', 'arts'), true)
})

test('student subject visibility follows academic pathway and never uses gender', () => {
  assert.deepEqual([...subjectsForPathway('science', allocations)].sort(), ['biology', 'english'])
  assert.deepEqual([...subjectsForPathway('arts', allocations)].sort(), ['english', 'literature'])
  assert.deepEqual([...subjectsForPathway('general', allocations)].sort(), ['english'])
  assert.deepEqual([...subjectsForPathway(null, allocations)].sort(), ['english'])
})
