import assert from 'node:assert/strict'
import test from 'node:test'
import { allocationLanes, isAllocationLaneAllowed, subjectsForPathway, type SubjectAllocation } from '../src/lib/allocation.ts'
import { initialDemoSubjectAllocations } from '../src/lib/demoSubjectAllocations.ts'

const allocations: SubjectAllocation[] = [
  { id: 'common', schoolId: 'school-a', classId: 'ss1', subjectId: 'english', pathway: null, isRequired: true },
  { id: 'science', schoolId: 'school-a', classId: 'ss1', subjectId: 'biology', pathway: 'science', isRequired: true },
  { id: 'arts', schoolId: 'school-a', classId: 'ss1', subjectId: 'literature', pathway: 'arts', isRequired: false },
]

test('junior classes allocate common subjects while senior classes configure pathway lanes', () => {
  assert.deepEqual(allocationLanes('JSS2'), [null])
  assert.deepEqual(allocationLanes('SS1'), [null, 'science', 'arts', 'commerce'])
  assert.equal(isAllocationLaneAllowed('JSS3', 'science'), false)
  assert.equal(isAllocationLaneAllowed('SS3', 'arts'), true)
  assert.equal(isAllocationLaneAllowed('SS3', 'commerce'), true)
})

test('student subject visibility follows academic pathway and never uses gender', () => {
  assert.deepEqual([...subjectsForPathway('science', allocations)].sort(), ['biology', 'english'])
  assert.deepEqual([...subjectsForPathway('arts', allocations)].sort(), ['english', 'literature'])
  assert.deepEqual([...subjectsForPathway('general', allocations)].sort(), ['english'])
  assert.deepEqual([...subjectsForPathway(null, allocations)].sort(), ['english'])
})

test('school demo portal subjects follow the same class and senior stream allocations', () => {
  const seed = initialDemoSubjectAllocations()
  const junior = seed.filter((item) => item.schoolId === 'demo-school' && item.classId === 'demo-class-jss1')
  const science = seed.filter((item) => item.schoolId === 'demo-school' && item.classId === 'demo-class-ss1')
  assert.deepEqual([...subjectsForPathway('general', junior)].sort(), ['demo-subject-english', 'demo-subject-mathematics'])
  assert.deepEqual([...subjectsForPathway('science', science)].sort(), ['demo-subject-biology', 'demo-subject-english', 'demo-subject-mathematics'])
  assert.deepEqual([...subjectsForPathway('arts', science)].sort(), ['demo-subject-english', 'demo-subject-literature', 'demo-subject-mathematics'])
  assert.equal(seed.some((item) => item.schoolId !== 'demo-school'), false)
})
