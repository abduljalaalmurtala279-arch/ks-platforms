export type AllocationPathway = 'science' | 'arts' | 'commerce' | null
export type StudentAcademicPathway = 'general' | 'science' | 'arts' | 'commerce' | null

export type SubjectAllocation = {
  id: string
  schoolId: string
  classId: string
  subjectId: string
  pathway: AllocationPathway
  isRequired: boolean
}

export function allocationLanes(className: string): AllocationPathway[] {
  return className.trim().toUpperCase().startsWith('SS')
    ? [null, 'science', 'arts', 'commerce']
    : [null]
}

export function isAllocationLaneAllowed(className: string, pathway: AllocationPathway): boolean {
  return allocationLanes(className).some((lane) => lane === pathway)
}

/** A null allocation is a common subject and applies to every pathway. */
export function subjectsForPathway(pathway: StudentAcademicPathway, allocations: SubjectAllocation[]): Set<string> {
  const currentPathway = pathway ?? 'general'
  return new Set(allocations
    .filter((allocation) => allocation.pathway === null || allocation.pathway === currentPathway)
    .map((allocation) => allocation.subjectId))
}
