import type { SubjectAllocation } from './allocation'

const demoSubjectAllocationSeed: SubjectAllocation[] = (() => {
  const classIds = [
    'demo-class-playgroup', 'demo-class-creche', ...[1, 2, 3, 4, 5].map((n) => `demo-class-nursery-${n}`),
    ...[1, 2, 3, 4, 5, 6].map((n) => `demo-class-primary-${n}`),
    'demo-class-jss1', 'demo-class-jss2', 'demo-class-jss3', 'demo-class-ss1', 'demo-class-ss2', 'demo-class-ss3',
  ]
  const commonIds = ['demo-subject-english', 'demo-subject-mathematics']
  const rows: SubjectAllocation[] = classIds.flatMap((classId) => commonIds.map((subjectId) => ({ id: `demo-allocation-${classId}-${subjectId}`, schoolId: 'demo-school', classId, subjectId, pathway: null, isRequired: true })))
  for (const classId of ['demo-class-ss1', 'demo-class-ss2', 'demo-class-ss3']) {
    rows.push(
      { id: `demo-allocation-${classId}-biology`, schoolId: 'demo-school', classId, subjectId: 'demo-subject-biology', pathway: 'science', isRequired: true },
      { id: `demo-allocation-${classId}-literature`, schoolId: 'demo-school', classId, subjectId: 'demo-subject-literature', pathway: 'arts', isRequired: true },
      { id: `demo-allocation-${classId}-commerce`, schoolId: 'demo-school', classId, subjectId: 'demo-subject-commerce', pathway: 'commerce', isRequired: true },
    )
  }
  return rows
})()

export function initialDemoSubjectAllocations(): SubjectAllocation[] {
  return demoSubjectAllocationSeed.map((item) => ({ ...item }))
}
