import { demoMode, requireSupabase } from './supabase'

export type ClassArmOption = { id: string; className: string; armName: string }
export type SessionOption = { id: string; name: string; isCurrent: boolean }
export type TermOption = { id: string; sessionId: string; sessionName: string; name: string; sequence: number; isCurrent: boolean }
export type TeacherAssignmentOption = { id: string; staffId: string; teacherName: string; classArmId: string; classLabel: string; subjectId: string; subjectName: string; sessionId: string; sessionName: string; isActive: boolean }
const demoTeacherAssignmentsKey = 'ks.demo.teacher-assignments.v1'
export type SubjectOption = { id: string; name: string; code: string | null; category: 'general' | 'science' | 'arts' | 'shared'; isActive: boolean }

const demoCatalogKey = 'ks.demo.catalog.v1'
type DemoCatalog = { classes: Array<{ id: string; name: string; sort_order: number }>; arms: ClassArmOption[]; subjects: SubjectOption[]; sessions: SessionOption[]; terms: TermOption[] }
const initialDemoCatalog: DemoCatalog = {
  classes: [{ id: 'demo-class-jss2', name: 'JSS2', sort_order: 2 }, { id: 'demo-class-ss1', name: 'SS1', sort_order: 4 }, { id: 'demo-class-ss2', name: 'SS2', sort_order: 5 }],
  arms: [{ id: 'demo-arm-jss2a', className: 'JSS2', armName: 'A' }, { id: 'demo-arm-ss1b', className: 'SS1', armName: 'B' }, { id: 'demo-arm-ss2a', className: 'SS2', armName: 'A' }],
  subjects: [{ id: 'demo-subject-english', name: 'English Language', code: 'ENG', category: 'general', isActive: true }, { id: 'demo-subject-mathematics', name: 'Mathematics', code: 'MTH', category: 'general', isActive: true }, { id: 'demo-subject-biology', name: 'Biology', code: 'BIO', category: 'science', isActive: true }, { id: 'demo-subject-literature', name: 'Literature in English', code: 'LIT', category: 'arts', isActive: true }],
  sessions: [{ id: 'demo-session', name: '2026/2027', isCurrent: true }],
  terms: [{ id: 'demo-term-1', sessionId: 'demo-session', sessionName: '2026/2027', name: 'First Term', sequence: 1, isCurrent: true }, { id: 'demo-term-2', sessionId: 'demo-session', sessionName: '2026/2027', name: 'Second Term', sequence: 2, isCurrent: false }, { id: 'demo-term-3', sessionId: 'demo-session', sessionName: '2026/2027', name: 'Third Term', sequence: 3, isCurrent: false }],
}

function readDemoCatalog(): DemoCatalog {
  if (typeof window === 'undefined') return initialDemoCatalog
  try {
    const stored = window.localStorage.getItem(demoCatalogKey)
    return stored ? { ...initialDemoCatalog, ...JSON.parse(stored) as Partial<DemoCatalog> } : initialDemoCatalog
  } catch { return initialDemoCatalog }
}
function writeDemoCatalog(catalog: DemoCatalog) {
  if (typeof window !== 'undefined') window.localStorage.setItem(demoCatalogKey, JSON.stringify(catalog))
}

export async function listClassArms(schoolId: string): Promise<ClassArmOption[]> {
  if (demoMode) return readDemoCatalog().arms
  const { data, error } = await requireSupabase().from('class_arms').select('id, name, classes(name)').eq('school_id', schoolId).order('name')
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; name: string; classes: { name: string } | null }
    return { id: record.id, className: record.classes?.name ?? '', armName: record.name }
  })
}

export async function listSessions(schoolId: string): Promise<SessionOption[]> {
  if (demoMode) return readDemoCatalog().sessions
  const { data, error } = await requireSupabase().from('academic_sessions').select('id, name, is_current').eq('school_id', schoolId).order('starts_on', { ascending: false })
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; name: string; is_current: boolean }
    return { id: record.id, name: record.name, isCurrent: record.is_current }
  })
}

export async function listClasses(schoolId: string): Promise<Array<{ id: string; name: string; sortOrder: number; arms: ClassArmOption[] }>> {
  if (demoMode) {
    const catalog = readDemoCatalog()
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
  if (demoMode) return readDemoCatalog().subjects
  const { data, error } = await requireSupabase().from('subjects').select('id, name, code, category, is_active').eq('school_id', schoolId).order('name')
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; name: string; code: string | null; category: SubjectOption['category']; is_active: boolean }
    return { id: record.id, name: record.name, code: record.code, category: record.category, isActive: record.is_active }
  })
}

export async function listTerms(schoolId: string): Promise<TermOption[]> {
  if (demoMode) return readDemoCatalog().terms
  const { data, error } = await requireSupabase().from('terms').select('id, academic_session_id, name, sequence, is_current, academic_sessions(name)').eq('school_id', schoolId).order('sequence')
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; academic_session_id: string; name: string; sequence: number; is_current: boolean; academic_sessions: { name: string } | null }
    return { id: record.id, sessionId: record.academic_session_id, sessionName: record.academic_sessions?.name ?? '', name: record.name, sequence: record.sequence, isCurrent: record.is_current }
  })
}

export async function createAcademicSession(schoolId: string, name: string, startsOn: string, endsOn: string): Promise<void> {
  const cleanName = name.trim()
  if (!cleanName) throw new Error('Enter an academic session name.')
  if (startsOn && endsOn && endsOn < startsOn) throw new Error('The end date must be after the start date.')
  if (demoMode) {
    const catalog = readDemoCatalog()
    if (catalog.sessions.some((item) => item.name.toLowerCase() === cleanName.toLowerCase())) throw new Error('That academic session already exists.')
    catalog.sessions.push({ id: `demo-session-${crypto.randomUUID()}`, name: cleanName, isCurrent: false })
    writeDemoCatalog(catalog)
    return
  }
  const { error } = await requireSupabase().from('academic_sessions').insert({ school_id: schoolId, name: cleanName, starts_on: startsOn || null, ends_on: endsOn || null, is_current: false })
  if (error) throw error
}

export async function setCurrentAcademicSession(schoolId: string, sessionId: string): Promise<void> {
  if (demoMode) {
    const catalog = readDemoCatalog()
    catalog.sessions = catalog.sessions.map((item) => ({ ...item, isCurrent: item.id === sessionId }))
    catalog.terms = catalog.terms.map((term) => ({ ...term, isCurrent: term.sessionId === sessionId && term.isCurrent }))
    writeDemoCatalog(catalog)
    return
  }
  const { error } = await requireSupabase().rpc('set_current_academic_session', { p_school_id: schoolId, p_session_id: sessionId })
  if (error) throw error
}

export async function createTerm(schoolId: string, sessionId: string, name: string, sequence: number): Promise<void> {
  if (demoMode) {
    const catalog = readDemoCatalog()
    if (catalog.terms.some((item) => item.sessionId === sessionId && (item.sequence === sequence || item.name.toLowerCase() === name.trim().toLowerCase()))) throw new Error('That term name or order already exists in this session.')
    const sessionName = catalog.sessions.find((item) => item.id === sessionId)?.name ?? ''
    catalog.terms.push({ id: `demo-term-${crypto.randomUUID()}`, sessionId, sessionName, name: name.trim(), sequence, isCurrent: false })
    writeDemoCatalog(catalog)
    return
  }
  const { error } = await requireSupabase().from('terms').insert({ school_id: schoolId, academic_session_id: sessionId, name: name.trim(), sequence })
  if (error) throw error
}

export async function listTeacherAssignments(schoolId: string): Promise<TeacherAssignmentOption[]> {
  if (demoMode) {
    const catalog = readDemoCatalog()
    const stored = typeof window === 'undefined' ? [] : JSON.parse(window.localStorage.getItem(demoTeacherAssignmentsKey) || '[]') as TeacherAssignmentOption[]
    return stored.map((assignment) => {
      const teacher = readDemoStaff().find((item) => item.id === assignment.staffId)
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
  if (demoMode) {
    const assignments = typeof window === 'undefined' ? [] : JSON.parse(window.localStorage.getItem(demoTeacherAssignmentsKey) || '[]') as TeacherAssignmentOption[]
    if (assignments.some((item) => item.staffId === assignment.staffId && item.classArmId === assignment.classArmId && item.subjectId === assignment.subjectId && item.sessionId === assignment.sessionId)) throw new Error('That teacher, class, subject and session assignment already exists.')
    if (typeof window !== 'undefined') window.localStorage.setItem(demoTeacherAssignmentsKey, JSON.stringify([...assignments, { ...assignment, id: `demo-teacher-assignment-${crypto.randomUUID()}`, teacherName: '', classLabel: '', subjectName: '', sessionName: '', isActive: true }]))
    return
  }
  const { error } = await requireSupabase().from('teacher_assignments').insert({ school_id: schoolId, staff_id: assignment.staffId, class_arm_id: assignment.classArmId, subject_id: assignment.subjectId, academic_session_id: assignment.sessionId })
  if (error) throw error
}

function readDemoStaff(): Array<{ id: string; fullName: string; isTeacher: boolean; status: string }> {
  const initial = [{ id: 'demo-staff-001', fullName: 'Demo Staff 001', isTeacher: true, status: 'active' }]
  if (typeof window === 'undefined') return initial
  try { const stored = window.localStorage.getItem('ks.demo.staff.v1'); return stored ? JSON.parse(stored) as Array<{ id: string; fullName: string; isTeacher: boolean; status: string }> : initial }
  catch { return initial }
}

export async function createClassArm(schoolId: string, className: string, armName: string): Promise<void> {
  const normalizedClass = className.trim().toUpperCase()
  const normalizedArm = armName.trim().toUpperCase()
  if (demoMode) {
    const catalog = readDemoCatalog()
    if (catalog.arms.some((arm) => arm.className === normalizedClass && arm.armName.toLowerCase() === normalizedArm.toLowerCase())) throw new Error('That class arm already exists.')
    let classRow = catalog.classes.find((item) => item.name === normalizedClass)
    if (!classRow) {
      const sortOrder = ['JSS1','JSS2','JSS3','SS1','SS2','SS3'].indexOf(normalizedClass) + 1
      if (sortOrder < 1) throw new Error('Select a JSS1–JSS3 or SS1–SS3 class.')
      classRow = { id: `demo-class-${crypto.randomUUID()}`, name: normalizedClass, sort_order: sortOrder }
      catalog.classes.push(classRow)
    }
    catalog.arms.push({ id: `demo-arm-${crypto.randomUUID()}`, className: normalizedClass, armName: normalizedArm })
    writeDemoCatalog(catalog)
    return
  }
  const client = requireSupabase()
  const sortOrder = ['JSS1','JSS2','JSS3','SS1','SS2','SS3'].indexOf(normalizedClass) + 1
  if (sortOrder < 1) throw new Error('Select a JSS1–JSS3 or SS1–SS3 class.')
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

export async function createSubject(schoolId: string, subject: Pick<SubjectOption, 'name' | 'code' | 'category'>): Promise<void> {
  const values = { name: subject.name.trim(), code: subject.code?.trim().toUpperCase() || null, category: subject.category }
  if (!values.name) throw new Error('Enter a subject name.')
  if (demoMode) {
    const catalog = readDemoCatalog()
    const duplicate = catalog.subjects.some((item) => item.name.toLowerCase() === values.name.toLowerCase() || (values.code && item.code?.toLowerCase() === values.code.toLowerCase()))
    if (duplicate) throw new Error('That subject name or code is already used by this school.')
    catalog.subjects.push({ id: `demo-subject-${crypto.randomUUID()}`, ...values, isActive: true })
    writeDemoCatalog(catalog)
    return
  }
  const { error } = await requireSupabase().from('subjects').insert({ school_id: schoolId, ...values })
  if (error) throw error
}
