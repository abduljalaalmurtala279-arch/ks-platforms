import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateSubjectResult, compileMasterList, type AssessmentComponent, type GradeBand } from '../src/lib/resultCalculations.ts'

const components: AssessmentComponent[] = [
  { id: 'ca1', name: 'CA1', maximum: 10, order: 1 },
  { id: 'ca2', name: 'CA2', maximum: 10, order: 2 },
  { id: 'exam', name: 'Examination', maximum: 80, order: 3 },
]
const grades: GradeBand[] = [
  { grade: 'A', minimum: 70, maximum: 100, remark: 'Excellent' },
  { grade: 'B', minimum: 50, maximum: 69.99, remark: 'Good' },
  { grade: 'F', minimum: 0, maximum: 49.99, remark: 'Needs support' },
]

test('calculates component totals, percentages, grade and remark from school maxima', () => {
  assert.deepEqual(calculateSubjectResult(components, [
    { componentId: 'ca1', score: 8 }, { componentId: 'ca2', score: 9 }, { componentId: 'exam', score: 65 },
  ], grades), { total: 82, maximum: 100, percentage: 82, grade: 'A', remark: 'Excellent', missingComponents: [], invalidComponents: [], complete: true })
})

test('keeps missing or invalid component scores incomplete', () => {
  const missing = calculateSubjectResult(components, [{ componentId: 'ca1', score: 7 }], grades)
  assert.equal(missing.complete, false)
  assert.deepEqual(missing.missingComponents, ['CA2', 'Examination'])
  const invalid = calculateSubjectResult(components, [
    { componentId: 'ca1', score: 11 }, { componentId: 'ca2', score: 5 }, { componentId: 'exam', score: 30 },
  ], grades)
  assert.deepEqual(invalid.invalidComponents, ['CA1'])
})

test('compiles alphabetically, leaves incomplete students visible and ranks ties consistently', () => {
  const students = [
    { studentId: '3', fullName: 'Zainab Ibrahim', registrationNumber: 'KS/3' },
    { studentId: '1', fullName: 'Amina Yusuf', registrationNumber: 'KS/1' },
    { studentId: '2', fullName: 'Chinedu Okafor', registrationNumber: 'KS/2' },
  ]
  const subjects = [{ id: 'math', name: 'Mathematics', components }]
  const records = [
    { studentId: '1', subjectId: 'math', status: 'approved' as const, components: [{ componentId: 'ca1', score: 8 }, { componentId: 'ca2', score: 8 }, { componentId: 'exam', score: 64 }] },
    { studentId: '2', subjectId: 'math', status: 'approved' as const, components: [{ componentId: 'ca1', score: 8 }, { componentId: 'ca2', score: 8 }, { componentId: 'exam', score: 64 }] },
  ]
  const rows = compileMasterList(students, subjects, records, grades)
  assert.deepEqual(rows.map((row) => row.fullName), ['Amina Yusuf', 'Chinedu Okafor', 'Zainab Ibrahim'])
  assert.equal(rows[0].position, 1)
  assert.equal(rows[1].position, 1)
  assert.equal(rows[2].position, null)
  assert.deepEqual(rows[2].missingSubjects, ['Mathematics'])
})
