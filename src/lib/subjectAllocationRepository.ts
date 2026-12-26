import { demoMode, requireSupabase } from './supabase'
import { isAllocationLaneAllowed, type AllocationPathway, type SubjectAllocation } from './allocation'
import { initialDemoSubjectAllocations } from './demoSubjectAllocations'

const demoKey = 'ks.demo.subject-allocations.v1'

function readDemoAllocations(): SubjectAllocation[] {
  if (typeof window === 'undefined') return initialDemoSubjectAllocations()
  try {
    const value = window.localStorage.getItem(demoKey)
    return value ? JSON.parse(value) as SubjectAllocation[] : initialDemoSubjectAllocations()
  } catch {
    return initialDemoSubjectAllocations()
  }
}

function writeDemoAllocations(allocations: SubjectAllocation[]) {
  if (typeof window !== 'undefined') window.localStorage.setItem(demoKey, JSON.stringify(allocations))
}

export async function listSubjectAllocations(schoolId: string): Promise<SubjectAllocation[]> {
  if (demoMode) return readDemoAllocations().filter((item) => item.schoolId === schoolId)

  const { data, error } = await requireSupabase()
    .from('class_subjects')
    .select('id, school_id, class_id, subject_id, pathway, is_required')
    .eq('school_id', schoolId)
    .limit(1000)
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; school_id: string; class_id: string; subject_id: string; pathway: AllocationPathway; is_required: boolean }
    return { id: record.id, schoolId: record.school_id, classId: record.class_id, subjectId: record.subject_id, pathway: record.pathway, isRequired: record.is_required }
  })
}

export async function saveSubjectAllocation(
  schoolId: string,
  className: string,
  classId: string,
  subjectId: string,
  pathway: AllocationPathway,
  isRequired: boolean,
): Promise<void> {
  if (!isAllocationLaneAllowed(className, pathway)) {
    throw new Error('Science and Arts pathways can only be configured for senior secondary classes.')
  }
  if (!classId || !subjectId) throw new Error('Choose a class and subject first.')

  if (demoMode) {
    const allocations = readDemoAllocations()
    const existing = allocations.find((item) => item.schoolId === schoolId && item.classId === classId && item.subjectId === subjectId && item.pathway === pathway)
    if (existing) {
      writeDemoAllocations(allocations.map((item) => item.id === existing.id ? { ...item, isRequired } : item))
      return
    }
    writeDemoAllocations([...allocations, { id: `demo-allocation-${crypto.randomUUID()}`, schoolId, classId, subjectId, pathway, isRequired }])
    return
  }

  const client = requireSupabase()
  let lookup = client.from('class_subjects').select('id').eq('school_id', schoolId).eq('class_id', classId).eq('subject_id', subjectId)
  lookup = pathway === null ? lookup.is('pathway', null) : lookup.eq('pathway', pathway)
  const { data: existing, error: lookupError } = await lookup.maybeSingle()
  if (lookupError) throw lookupError
  if (existing) {
    const { error } = await client.from('class_subjects').update({ is_required: isRequired }).eq('school_id', schoolId).eq('id', existing.id)
    if (error) throw error
    return
  }
  const { error } = await client.from('class_subjects').insert({ school_id: schoolId, class_id: classId, subject_id: subjectId, pathway, is_required: isRequired })
  if (error) throw error
}

export async function removeSubjectAllocation(schoolId: string, classId: string, subjectId: string, pathway: AllocationPathway): Promise<void> {
  if (demoMode) {
    writeDemoAllocations(readDemoAllocations().filter((item) => !(item.schoolId === schoolId && item.classId === classId && item.subjectId === subjectId && item.pathway === pathway)))
    return
  }

  let query = requireSupabase().from('class_subjects').delete().eq('school_id', schoolId).eq('class_id', classId).eq('subject_id', subjectId)
  query = pathway === null ? query.is('pathway', null) : query.eq('pathway', pathway)
  const { error } = await query
  if (error) throw error
}
