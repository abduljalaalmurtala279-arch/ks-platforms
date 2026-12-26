export type AssessmentComponent = { id: string; name: string; maximum: number; order: number }
export type GradeBand = { grade: string; minimum: number; maximum: number; remark: string }
export type ComponentEntry = { componentId: string; score: number | null }

export type SubjectResult = {
  total: number | null
  maximum: number
  percentage: number | null
  grade: string | null
  remark: string | null
  missingComponents: string[]
  invalidComponents: string[]
  complete: boolean
}

/** Calculate a subject result from the configured component maxima, without fixed CA/exam weights. */
export function calculateSubjectResult(
  components: AssessmentComponent[],
  entries: ComponentEntry[],
  grades: GradeBand[],
): SubjectResult {
  const ordered = [...components].sort((a, b) => a.order - b.order)
  const maximum = ordered.reduce((sum, component) => sum + component.maximum, 0)
  const scoreByComponent = new Map(entries.map((entry) => [entry.componentId, entry.score]))
  const missingComponents = ordered.filter((item) => scoreByComponent.get(item.id) === null || scoreByComponent.get(item.id) === undefined).map((item) => item.name)
  const invalidComponents = ordered.filter((item) => {
    const score = scoreByComponent.get(item.id)
    return score !== null && score !== undefined && (!Number.isFinite(score) || score < 0 || score > item.maximum)
  }).map((item) => item.name)
  const complete = ordered.length > 0 && missingComponents.length === 0 && invalidComponents.length === 0 && maximum > 0
  if (!complete) return { total: null, maximum, percentage: null, grade: null, remark: null, missingComponents, invalidComponents, complete: false }
  const total = ordered.reduce((sum, component) => sum + (scoreByComponent.get(component.id) as number), 0)
  const percentage = Math.round((total / maximum) * 10000) / 100
  const band = grades.find((item) => percentage >= item.minimum && percentage <= item.maximum)
  return { total, maximum, percentage, grade: band?.grade ?? null, remark: band?.remark ?? null, missingComponents: [], invalidComponents: [], complete: true }
}

export type MasterListStudent = { studentId: string; fullName: string; registrationNumber: string }
export type MasterListSubjectRecord = { studentId: string; subjectId: string; components: ComponentEntry[]; status: 'draft' | 'submitted' | 'returned' | 'approved' | 'published' }
export type MasterListSubject = { id: string; name: string; components: AssessmentComponent[] }
export type MasterListRow = {
  studentId: string
  fullName: string
  registrationNumber: string
  subjects: Array<{ subjectId: string; subjectName: string; result: SubjectResult; status: MasterListSubjectRecord['status'] | 'missing' }>
  total: number | null
  average: number | null
  position: number | null
  missingSubjects: string[]
  unsubmittedSubjects: string[]
  awaitingReviewSubjects: string[]
  returnedSubjects: string[]
  complete: boolean
}

/** Compile from source result rows; absent subjects stay visible and prevent a complete result. */
export function compileMasterList(
  students: MasterListStudent[],
  subjects: MasterListSubject[],
  records: MasterListSubjectRecord[],
  grades: GradeBand[],
): MasterListRow[] {
  const rows = students.map((student): MasterListRow => {
    const subjectResults = subjects.map((subject) => {
      const record = records.find((item) => item.studentId === student.studentId && item.subjectId === subject.id)
      return {
        subjectId: subject.id,
        subjectName: subject.name,
        result: calculateSubjectResult(subject.components, record?.components ?? [], grades),
        status: record?.status ?? 'missing' as const,
      }
    })
    const missingSubjects = subjectResults.filter((item) => !item.result.complete || item.status === 'missing').map((item) => item.subjectName)
    const unsubmittedSubjects = subjectResults.filter((item) => item.status === 'draft' || item.status === 'missing').map((item) => item.subjectName)
    const awaitingReviewSubjects = subjectResults.filter((item) => item.status === 'submitted').map((item) => item.subjectName)
    const returnedSubjects = subjectResults.filter((item) => item.status === 'returned').map((item) => item.subjectName)
    const complete = subjectResults.length > 0 && missingSubjects.length === 0 && subjectResults.every((item) => item.status === 'approved' || item.status === 'published')
    const total = complete ? subjectResults.reduce((sum, item) => sum + (item.result.total ?? 0), 0) : null
    const average = complete ? Math.round(subjectResults.reduce((sum, item) => sum + (item.result.percentage ?? 0), 0) / subjectResults.length * 100) / 100 : null
    return { studentId: student.studentId, fullName: student.fullName, registrationNumber: student.registrationNumber, subjects: subjectResults, total, average, position: null, missingSubjects, unsubmittedSubjects, awaitingReviewSubjects, returnedSubjects, complete }
  })
  const ranked = rows.filter((row) => row.complete && row.average !== null).sort((a, b) => (b.average as number) - (a.average as number))
  let previousAverage: number | null = null
  let previousPosition = 0
  for (let index = 0; index < ranked.length; index++) {
    const current = ranked[index]
    const position = current.average === previousAverage ? previousPosition : index + 1
    current.position = position
    previousAverage = current.average
    previousPosition = position
  }
  return rows.sort((a, b) => a.fullName.localeCompare(b.fullName, 'en-NG', { sensitivity: 'base' }))
}
