import { demoMode, requireSupabase } from './supabase'
import { demoTeacherAssignmentSeeds } from './demoTeacherAssignmentSeeds'

export type ClassArmOption = { id: string; className: string; armName: string }
export type SessionOption = { id: string; name: string; startsOn: string | null; endsOn: string | null; isCurrent: boolean }
export type TermOption = { id: string; sessionId: string; sessionName: string; name: string; sequence: number; startsOn: string | null; endsOn: string | null; isCurrent: boolean }
export type TeacherAssignmentOption = { id: string; staffId: string; teacherName: string; classArmId: string; classLabel: string; subjectId: string; subjectName: string; sessionId: string; sessionName: string; isActive: boolean }
const demoTeacherAssignmentsKey = (schoolId: string) => `ks.demo.teacher-assignments.${schoolId}.v1`
export type SubjectOption = { id: string; name: string; code: string | null; category: 'general' | 'science' | 'arts' | 'commerce' | 'shared'; isActive: boolean }
const initialDemoTeacherAssignments: TeacherAssignmentOption[] = demoTeacherAssignmentSeeds.map((item) => ({ ...item, teacherName: '', classLabel: '', subjectName: '', sessionName: '', isActive: true }))

const demoCatalogKey = 'ks.demo.catalog.v1'
type DemoCatalog = { classes: Array<{ id: string; name: string; sort_order: number }>; arms: ClassArmOption[]; subjects: SubjectOption[]; sessions: SessionOption[]; terms: TermOption[] }
const emptyDemoCatalog: DemoCatalog = { classes: [], arms: [], subjects: [], sessions: [], terms: [] }
const initialDemoCatalog: DemoCatalog = {
  classes: [
    { id: 'demo-class-playgroup', name: 'Playgroup', sort_order: 1 }, { id: 'demo-class-creche', name: 'Creche', sort_order: 2 },
    ...[1, 2, 3, 4, 5].map((n, index) => ({ id: `demo-class-nursery-${n}`, name: `Nursery ${n}`, sort_order: 3 + index })),
    ...[1, 2, 3, 4, 5, 6].map((n, index) => ({ id: `demo-class-primary-${n}`, name: `Primary ${n}`, sort_order: 8 + index })),
    ...[1, 2, 3].map((n, index) => ({ id: `demo-class-jss${n}`, name: `JSS${n}`, sort_order: 14 + index })),
    ...[1, 2, 3].map((n, index) => ({ id: `demo-class-ss${n}`, name: `SS${n}`, sort_order: 17 + index })),
  ],
  arms: [
    ...['Playgroup','Creche','Nursery 1','Nursery 2','Nursery 3','Nursery 4','Nursery 5','Primary 1','Primary 2','Primary 3','Primary 4','Primary 5','Primary 6'].map((className, index) => ({ id: `demo-arm-foundation-${index + 1}`, className, armName: 'A' })),
    { id: 'demo-arm-jss1a', className: 'JSS1', armName: 'A' }, { id: 'demo-arm-jss1b', className: 'JSS1', armName: 'B' }, { id: 'demo-arm-jss2a', className: 'JSS2', armName: 'A' }, { id: 'demo-arm-jss2b', className: 'JSS2', armName: 'B' }, { id: 'demo-arm-jss3a', className: 'JSS3', armName: 'A' },
    { id: 'demo-arm-ss1a', className: 'SS1', armName: 'A' }, { id: 'demo-arm-ss1b', className: 'SS1', armName: 'B' }, { id: 'demo-arm-ss2a', className: 'SS2', armName: 'A' }, { id: 'demo-arm-ss3a', className: 'SS3', armName: 'A' },
  ],
  subjects: [
    { id: 'demo-subject-english', name: 'English Language', code: 'ENG', category: 'general', isActive: true }, { id: 'demo-subject-mathematics', name: 'Mathematics', code: 'MTH', category: 'general', isActive: true },
    { id: 'demo-subject-basic-science', name: 'Basic Science', code: 'BSC', category: 'general', isActive: true }, { id: 'demo-subject-social-studies', name: 'Social Studies', code: 'SOS', category: 'general', isActive: true },
    { id: 'demo-subject-biology', name: 'Biology', code: 'BIO', category: 'science', isActive: true }, { id: 'demo-subject-literature', name: 'Literature in English', code: 'LIT', category: 'arts', isActive: true }, { id: 'demo-subject-commerce', name: 'Commerce', code: 'COM', category: 'commerce', isActive: true },
  ],
  sessions: [{ id: 'demo-session', name: '2026/2027', startsOn: '2026-09-14', endsOn: '2027-07-23', isCurrent: true }],
  terms: [{ id: 'demo-term-1', sessionId: 'demo-session', sessionName: '2026/2027', name: 'First Term', sequence: 1, startsOn: '2026-09-14', endsOn: '2026-12-18', isCurrent: false }, { id: 'demo-term-2', sessionId: 'demo-session', sessionName: '2026/2027', name: 'Second Term', sequence: 2, startsOn: '2027-01-11', endsOn: '2027-04-02', isCurrent: true }, { id: 'demo-term-3', sessionId: 'demo-session', sessionName: '2026/2027', name: 'Third Term', sequence: 3, startsOn: '2027-04-26', endsOn: '2027-07-23', isCurrent: false }],
}

function readDemoCatalog(schoolId: string): DemoCatalog {
  const baseCatalog = schoolId === 'demo-school' ? initialDemoCatalog : emptyDemoCatalog
  if (typeof window === 'undefined') return baseCatalog
  try {
    const key = `${demoCatalogKey}.${schoolId}`
    const stored = window.localStorage.getItem(key) ?? (schoolId === 'demo-school' ? window.localStorage.getItem(demoCatalogKey) : null)
    if (stored && !window.localStorage.getItem(key)) window.localStorage.setItem(key, stored)
    if (stored) return { ...baseCatalog, ...JSON.parse(stored) as Partial<DemoCatalog> }
    return baseCatalog
  } catch { return baseCatalog }
}
function writeDemoCatalog(schoolId: string, catalog: DemoCatalog) {
  if (typeof window !== 'undefined') window.localStorage.setItem(`${demoCatalogKey}.${schoolId}`, JSON.stringify(catalog))
}

export function getCurrentDemoAcademicPeriod(schoolId: string) {
  const catalog = readDemoCatalog(schoolId)
  const session = catalog.sessions.find((item) => item.isCurrent)
  const term = session ? catalog.terms.find((item) => item.sessionId === session.id && item.isCurrent) : undefined
  return { sessionName: session?.name ?? 'No current session', termName: term?.name ?? 'No current term' }
}

export async function listClassArms(schoolId: string): Promise<ClassArmOption[]> {
  if (demoMode) return readDemoCatalog(schoolId).arms
  const { data, error } = await requireSupabase().from('class_arms').select('id, name, classes(name)').eq('school_id', schoolId).order('name')
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; name: string; classes: { name: string } | null }
    return { id: record.id, className: record.classes?.name ?? '', armName: record.name }
  })
}

export async function listSessions(schoolId: string): Promise<SessionOption[]> {
  if (demoMode) return readDemoCatalog(schoolId).sessions
  const { data, error } = await requireSupabase().from('academic_sessions').select('id, name, starts_on, ends_on, is_current').eq('school_id', schoolId).order('starts_on', { ascending: false })
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; name: string; starts_on: string | null; ends_on: string | null; is_current: boolean }
    return { id: record.id, name: record.name, startsOn: record.starts_on, endsOn: record.ends_on, isCurrent: record.is_current }
  })
}

export async function listClasses(schoolId: string): Promise<Array<{ id: string; name: string; sortOrder: number; arms: ClassArmOption[] }>> {
  if (demoMode) {
    const catalog = readDemoCatalog(schoolId)
    return catalog.classes.map((item) => ({ id: item.id, name: item.name, sortOrder: item.sort_order, arms: catalog.arms.filter((arm) => arm.className === item.name) }))
  }
  const { data, error } = await requireSupabase().from('classes').select('id, name, sort_order, class_arms(id, name)').eq('school_id', schoolId).order('sort_order')
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; name: string; sort_order: number; class_arms: Array<{ id: string; name: string }> }
    return { id: record.id, name: record.name, sortOrder: record.sort_order, arms: record.class_arms.map((arm) => ({ id: arm.id, className: record.name, armName: arm.name })) }
  })
}

export async function listSubjects(schoolId: string): Promise<SubjectOption[]> {
  if (demoMode) return readDemoCatalog(schoolId).subjects
  const { data, error } = await requireSupabase().from('subjects').select('id, name, code, category, is_active').eq('school_id', schoolId).order('name')
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; name: string; code: string | null; category: SubjectOption['category']; is_active: boolean }
    return { id: record.id, name: record.name, code: record.code, category: record.category, isActive: record.is_active }
  })
}

export async function listTerms(schoolId: string): Promise<TermOption[]> {
  if (demoMode) return readDemoCatalog(schoolId).terms
  const { data, error } = await requireSupabase().from('terms').select('id, academic_session_id, name, sequence, starts_on, ends_on, is_current, academic_sessions(name)').eq('school_id', schoolId).order('sequence')
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; academic_session_id: string; name: string; sequence: number; starts_on: string | null; ends_on: string | null; is_current: boolean; academic_sessions: { name: string } | null }
    return { id: record.id, sessionId: record.academic_session_id, sessionName: record.academic_sessions?.name ?? '', name: record.name, sequence: record.sequence, startsOn: record.starts_on, endsOn: record.ends_on, isCurrent: record.is_current }
  })
}

export async function createAcademicSession(schoolId: string, name: string, startsOn: string, endsOn: string): Promise<void> {
  const cleanName = name.trim()
  if (!cleanName) throw new Error('Enter an academic session name.')
  if (startsOn && endsOn && endsOn < startsOn) throw new Error('The end date must be after the start date.')
  if (demoMode) {
    const catalog = readDemoCatalog(schoolId)
    if (catalog.sessions.some((item) => item.name.toLowerCase() === cleanName.toLowerCase())) throw new Error('That academic session already exists.')
    catalog.sessions.push({ id: `demo-session-${crypto.randomUUID()}`, name: cleanName, startsOn: startsOn || null, endsOn: endsOn || null, isCurrent: false })
    writeDemoCatalog(schoolId, catalog)
    return
  }
  const { error } = await requireSupabase().from('academic_sessions').insert({ school_id: schoolId, name: cleanName, starts_on: startsOn || null, ends_on: endsOn || null, is_current: false })
  if (error) throw error
}

export async function setCurrentAcademicSession(schoolId: string, sessionId: string): Promise<void> {
  if (demoMode) {
    const catalog = readDemoCatalog(schoolId)
    catalog.sessions = catalog.sessions.map((item) => ({ ...item, isCurrent: item.id === sessionId }))
    catalog.terms = catalog.terms.map((term) => ({ ...term, isCurrent: term.sessionId === sessionId && term.isCurrent }))
    writeDemoCatalog(schoolId, catalog)
    return
  }
  const { error } = await requireSupabase().rpc('set_current_academic_session', { p_school_id: schoolId, p_session_id: sessionId })
  if (error) throw error
}

export async function setCurrentTerm(schoolId: string, sessionId: string, termId: string): Promise<void> {
  if (demoMode) {
    const catalog = readDemoCatalog(schoolId)
    catalog.terms = catalog.terms.map((term) => term.sessionId === sessionId ? { ...term, isCurrent: term.id === termId } : term)
    writeDemoCatalog(schoolId, catalog)
    return
  }
  const client = requireSupabase()
  const { data: current, error: readError } = await client.from('terms').select('id').eq('school_id', schoolId).eq('academic_session_id', sessionId).eq('is_current', true)
  if (readError) throw readError
  const currentIds = (dataOrEmpty(current) as Array<{ id: string }>).map((item) => item.id)
  const { error: clearError } = await client.from('terms').update({ is_current: false }).eq('school_id', schoolId).eq('academic_session_id', sessionId).eq('is_current', true)
  if (clearError) throw clearError
  const { error: setError } = await client.from('terms').update({ is_current: true }).eq('school_id', schoolId).eq('academic_session_id', sessionId).eq('id', termId)
  if (setError) {
    if (currentIds.length) await client.from('terms').update({ is_current: true }).eq('school_id', schoolId).eq('id', currentIds[0])
    throw setError
  }
}

export async function createTerm(schoolId: string, sessionId: string, name: string, sequence: number): Promise<void> {
  return createTermWithDates(schoolId, sessionId, name, sequence, '', '')
}

export async function createTermWithDates(schoolId: string, sessionId: string, name: string, sequence: number, startsOn: string, endsOn: string): Promise<void> {
  if (startsOn && endsOn && endsOn < startsOn) throw new Error('The term end date must be after its start date.')
  if (demoMode) {
    const catalog = readDemoCatalog(schoolId)
    if (catalog.terms.some((item) => item.sessionId === sessionId && (item.sequence === sequence || item.name.toLowerCase() === name.trim().toLowerCase()))) throw new Error('That term name or order already exists in this session.')
    const sessionName = catalog.sessions.find((item) => item.id === sessionId)?.name ?? ''
    catalog.terms.push({ id: `demo-term-${crypto.randomUUID()}`, sessionId, sessionName, name: name.trim(), sequence, startsOn: startsOn || null, endsOn: endsOn || null, isCurrent: false })
    writeDemoCatalog(schoolId, catalog)
    return
  }
  const { error } = await requireSupabase().from('terms').insert({ school_id: schoolId, academic_session_id: sessionId, name: name.trim(), sequence, starts_on: startsOn || null, ends_on: endsOn || null })
  if (error) throw error
}

function dataOrEmpty<T>(value: T | null): T | [] { return value ?? [] }

export async function listTeacherAssignments(schoolId: string): Promise<TeacherAssignmentOption[]> {
  if (demoMode) {
    const catalog = readDemoCatalog(schoolId)
    const initial = schoolId === 'demo-school' ? initialDemoTeacherAssignments : []
    let stored = initial
    const key = demoTeacherAssignmentsKey(schoolId)
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(key) ?? (schoolId === 'demo-school' ? window.localStorage.getItem('ks.demo.teacher-assignments.v1') : null)
      if (saved && !window.localStorage.getItem(key)) window.localStorage.setItem(key, saved)
      if (saved !== null) {
        try { stored = JSON.parse(saved) as TeacherAssignmentOption[] }
        catch { stored = initial }
      } else {
        window.localStorage.setItem(key, JSON.stringify(initial))
      }
    }
    return stored.map((assignment) => {
      const teacher = readDemoStaff(schoolId).find((item) => item.id === assignment.staffId)
      const arm = catalog.arms.find((item) => item.id === assignment.classArmId)
      const subject = catalog.subjects.find((item) => item.id === assignment.subjectId)
      const session = catalog.sessions.find((item) => item.id === assignment.sessionId)
      return { ...assignment, teacherName: teacher?.fullName ?? 'Teacher', classLabel: arm ? `${arm.className} · ${arm.armName}` : '', subjectName: subject?.name ?? '', sessionName: session?.name ?? '' }
    })
  }
  const { data, error } = await requireSupabase().from('teacher_assignments').select('id, staff_id, class_arm_id, subject_id, academic_session_id, is_active, staff(full_name), class_arms(name, classes(name)), subjects(name), academic_sessions(name)').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(500)
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; staff_id: string; class_arm_id: string; subject_id: string; academic_session_id: string; is_active: boolean; staff: { full_name: string } | null; class_arms: { name: string; classes: { name: string } | null } | null; subjects: { name: string } | null; academic_sessions: { name: string } | null }
    return { id: record.id, staffId: record.staff_id, teacherName: record.staff?.full_name ?? 'Teacher', classArmId: record.class_arm_id, classLabel: `${record.class_arms?.classes?.name ?? ''} · ${record.class_arms?.name ?? ''}`, subjectId: record.subject_id, subjectName: record.subjects?.name ?? '', sessionId: record.academic_session_id, sessionName: record.academic_sessions?.name ?? '', isActive: record.is_active }
  })
}

export async function createTeacherAssignment(schoolId: string, assignment: Omit<TeacherAssignmentOption, 'id' | 'teacherName' | 'classLabel' | 'subjectName' | 'sessionName' | 'isActive'>): Promise<void> {
  return createTeacherAssignments(schoolId, [assignment])
}

export async function createTeacherAssignments(schoolId: string, assignmentsToCreate: Array<Omit<TeacherAssignmentOption, 'id' | 'teacherName' | 'classLabel' | 'subjectName' | 'sessionName' | 'isActive'>>): Promise<void> {
  if (demoMode) {
    const initial = schoolId === 'demo-school' ? initialDemoTeacherAssignments : []
    let assignments = initial
    const key = demoTeacherAssignmentsKey(schoolId)
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(key)
      if (saved !== null) {
        try { assignments = JSON.parse(saved) as TeacherAssignmentOption[] }
        catch { assignments = initial }
      }
    }
    const unique = assignmentsToCreate.filter((next) => !assignments.some((item) => item.staffId === next.staffId && item.classArmId === next.classArmId && item.subjectId === next.subjectId && item.sessionId === next.sessionId))
    if (unique.length === 0) throw new Error('That teacher already has all selected subjects for this class and session.')
    if (typeof window !== 'undefined') window.localStorage.setItem(key, JSON.stringify([...assignments, ...unique.map((assignment) => ({ ...assignment, id: `demo-teacher-assignment-${crypto.randomUUID()}`, teacherName: '', classLabel: '', subjectName: '', sessionName: '', isActive: true }))]))
    return
  }
  const values = assignmentsToCreate.map((assignment) => ({ school_id: schoolId, staff_id: assignment.staffId, class_arm_id: assignment.classArmId, subject_id: assignment.subjectId, academic_session_id: assignment.sessionId }))
  const { error } = await requireSupabase().from('teacher_assignments').insert(values)
  if (error) throw error
}

function readDemoStaff(schoolId: string): Array<{ id: string; schoolId: string; fullName: string; isTeacher: boolean; status: string }> {
  const initial = [
    { id: 'demo-staff-001', schoolId: 'demo-school', fullName: 'Tunde Balogun', isTeacher: true, status: 'active' },
    { id: 'demo-staff-003', schoolId: 'demo-school', fullName: 'Chinedu Okoro', isTeacher: true, status: 'active' },
    { id: 'demo-staff-008', schoolId: 'demo-school', fullName: 'Fatima Ahmed', isTeacher: true, status: 'active' },
  ]
  if (typeof window === 'undefined') return schoolId === 'demo-school' ? initial : []
  try { const stored = window.localStorage.getItem('ks.demo.staff.v1'); const all = stored ? JSON.parse(stored) as Array<{ id: string; schoolId: string; fullName: string; isTeacher: boolean; status: string }> : initial; return all.filter((item) => item.schoolId === schoolId) }
  catch { return schoolId === 'demo-school' ? initial : [] }
}

export async function createClassArm(schoolId: string, className: string, armName: string): Promise<void> {
  const normalizedClass = className.trim().toUpperCase()
  const normalizedArm = armName.trim().toUpperCase()
  if (demoMode) {
    const catalog = readDemoCatalog(schoolId)
    if (catalog.arms.some((arm) => arm.className.toUpperCase() === normalizedClass && arm.armName.toUpperCase() === normalizedArm)) throw new Error('That class arm already exists.')
    let classRow = catalog.classes.find((item) => item.name.toUpperCase() === normalizedClass)
    if (!classRow) {
      const sortOrder = classSortOrder(normalizedClass)
      if (sortOrder < 1) throw new Error('Select a supported school class.')
      classRow = { id: `demo-class-${crypto.randomUUID()}`, name: normalizedClass, sort_order: sortOrder }
      catalog.classes.push(classRow)
    }
    catalog.arms.push({ id: `demo-arm-${crypto.randomUUID()}`, className: classRow.name, armName: normalizedArm })
    writeDemoCatalog(schoolId, catalog)
    return
  }
  const client = requireSupabase()
  const sortOrder = demoMode ? classSortOrder(normalizedClass) : ['JSS1','JSS2','JSS3','SS1','SS2','SS3'].indexOf(normalizedClass) + 1
  if (sortOrder < 1) throw new Error('The current database supports JSS1–JSS3 and SS1–SS3. Foundation and primary classes need an approved schema update.')
  let { data: existing, error } = await client.from('classes').select('id').eq('school_id', schoolId).eq('name', normalizedClass).maybeSingle()
  if (error) throw error
  if (!existing) {
    const inserted = await client.from('classes').insert({ school_id: schoolId, name: normalizedClass, sort_order: sortOrder }).select('id').single()
    if (inserted.error) throw inserted.error
    existing = inserted.data
  }
  const result = await client.from('class_arms').insert({ school_id: schoolId, class_id: existing.id, name: normalizedArm })
  if (result.error) throw result.error
}

export function classSortOrder(className: string): number {
  const normalized = className.trim().toUpperCase()
  const names = ['Playgroup','Creche', ...Array.from({ length: 5 }, (_, index) => `Nursery ${index + 1}`), ...Array.from({ length: 6 }, (_, index) => `Primary ${index + 1}`), 'JSS1','JSS2','JSS3','SS1','SS2','SS3']
  return names.findIndex((name) => name.toUpperCase() === normalized) + 1
}

export async function createSubject(schoolId: string, subject: Pick<SubjectOption, 'name' | 'code'>): Promise<SubjectOption> {
  // The subject catalogue keeps its legacy category column for compatibility.
  // Actual applicability is defined by class_subjects allocations.
  const values = { name: subject.name.trim(), code: subject.code?.trim().toUpperCase() || null, category: 'shared' as const }
  if (!values.name) throw new Error('Enter a subject name.')
  if (demoMode) {
    const catalog = readDemoCatalog(schoolId)
    const duplicate = catalog.subjects.some((item) => item.name.toLowerCase() === values.name.toLowerCase() || (values.code && item.code?.toLowerCase() === values.code.toLowerCase()))
    if (duplicate) throw new Error('That subject name or code is already used by this school.')
    const created = { id: `demo-subject-${crypto.randomUUID()}`, ...values, isActive: true }
    catalog.subjects.push(created)
    writeDemoCatalog(schoolId, catalog)
    return created
  }
  const created = { id: crypto.randomUUID(), ...values, isActive: true }
  const { error } = await requireSupabase().from('subjects').insert({ id: created.id, school_id: schoolId, ...values })
  if (error) throw error
  return created
}

