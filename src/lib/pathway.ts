export type SubjectPathway = 'science' | 'arts' | 'commerce'

export type StudentPathwayHistory = {
  id: string
  schoolId: string
  studentId: string
  previousPathway: string | null
  newPathway: SubjectPathway
  effectiveOn: string
  reason: string
  createdAt: string
}

export function isSeniorSecondaryClass(className: string): boolean {
  return className.trim().toUpperCase().startsWith('SS')
}

export function validatePathwayChange(className: string, pathway: string, reason: string): string | null {
  if (!isSeniorSecondaryClass(className)) return 'Science and Arts pathways are available only in senior secondary classes.'
  if (!['science', 'arts', 'commerce'].includes(pathway)) return 'Choose Science, Arts or Commerce.'
  if (reason.trim().length < 8) return 'Enter a reason with at least 8 characters.'
  return null
}
