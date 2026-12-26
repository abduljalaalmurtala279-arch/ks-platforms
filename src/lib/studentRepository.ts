import { demoMode, requireSupabase } from './supabase'
import { listClassArms, listSessions } from './schoolCatalog'
import { validatePathwayChange, type StudentPathwayHistory, type SubjectPathway } from './pathway'

export type StudentStatus = 'active' | 'inactive' | 'withdrawn'
export type StudentPathway = 'general' | 'science' | 'arts' | 'commerce' | null

export type StudentRecord = {
  id: string
  schoolId: string
  fullName: string
  registrationNumber: string
  gender: string
  dateOfBirth: string | null
  passportPath: string | null
  guardianName: string
  guardianPhone: string
  guardianEmail: string
  contactPhone: string
  contactEmail: string
  classArmId: string | null
  classLabel: string
  academicSessionId: string | null
  academicTermId: string | null
  academicSessionLabel: string
  status: StudentStatus
  pathway: StudentPathway
  createdAt: string
}

export type StudentInput = Omit<StudentRecord, 'id' | 'schoolId' | 'classLabel' | 'academicSessionLabel' | 'createdAt'>

type StudentRow = {
  id: string
  school_id: string
  full_name: string
  registration_number: string
  gender: string
  date_of_birth: string | null
  passport_path: string | null
  guardian_details: { name?: string; phone?: string; email?: string } | null
  contact_details: { phone?: string; email?: string } | null
  class_arm_id: string | null
  academic_session_id: string | null
  status: StudentStatus
  pathway: StudentPathway
  created_at: string
  class_arms?: { name: string; classes?: { name: string } | null } | null
  academic_sessions?: { name: string } | null
}

const demoKey = 'ks.demo.students.v1'
const demoPathwayHistoryKey = 'ks.demo.student-pathway-history.v1'

const seededDemoStudents: StudentRecord[] = [
  { id: 'demo-student-001', schoolId: 'demo-school', fullName: 'Demo Learner 001', registrationNumber: 'KS-DEMO-001', gender: 'Female', dateOfBirth: '2011-04-12', passportPath: null, guardianName: 'Demo Guardian 001', guardianPhone: '0800 000 0001', guardianEmail: '', contactPhone: '', contactEmail: '', classArmId: 'demo-arm-jss2a', classLabel: 'JSS 2 · A', academicSessionId: 'demo-session', academicTermId: 'demo-term-2', academicSessionLabel: '2026/2027', status: 'active', pathway: null, createdAt: '2026-05-18T09:00:00.000Z' },
  { id: 'demo-student-002', schoolId: 'demo-school', fullName: 'Demo Learner 002', registrationNumber: 'KS-DEMO-002', gender: 'Male', dateOfBirth: '2010-10-23', passportPath: null, guardianName: 'Demo Guardian 002', guardianPhone: '0800 000 0002', guardianEmail: '', contactPhone: '', contactEmail: '', classArmId: 'demo-arm-ss1b', classLabel: 'SS 1 · B', academicSessionId: 'demo-session', academicTermId: 'demo-term-2', academicSessionLabel: '2026/2027', status: 'active', pathway: 'science', createdAt: '2026-05-19T09:00:00.000Z' },
  { id: 'demo-student-003', schoolId: 'demo-school', fullName: 'Demo Learner 003', registrationNumber: 'KS/26/003', gender: 'Female', dateOfBirth: '2010-07-02', passportPath: null, guardianName: 'Demo Guardian 003', guardianPhone: '0800 000 0003', guardianEmail: '', contactPhone: '', contactEmail: '', classArmId: 'demo-arm-ss2a', classLabel: 'SS 2 · A', academicSessionId: 'demo-session', academicTermId: 'demo-term-2', academicSessionLabel: '2026/2027', status: 'active', pathway: 'arts', createdAt: '2026-05-20T09:00:00.000Z' },
]

const demoStudentNames = [
  ['Amina Yusuf', 'KS/26/001', 'Hauwa Yusuf', '0803 555 2001'],
  ['Chinedu Okafor', 'KS/26/002', 'Ngozi Okafor', '0803 555 2002'],
  ['Zainab Ibrahim', 'KS/26/003', 'Amina Ibrahim', '0803 555 2003'],
] as const
const realisticDemoStudents: StudentRecord[] = [
  ...seededDemoStudents.map((student, index) => ({ ...student, fullName: demoStudentNames[index][0], registrationNumber: demoStudentNames[index][1], guardianName: demoStudentNames[index][2], guardianPhone: demoStudentNames[index][3] })),
  { ...seededDemoStudents[0], id: 'demo-student-004', fullName: 'Tunde Adeyemi', registrationNumber: 'KS/26/004', gender: 'Male', dateOfBirth: '2011-08-17', guardianName: 'Bola Adeyemi', guardianPhone: '0803 555 2004' },
  { ...seededDemoStudents[1], id: 'demo-student-005', fullName: 'Ngozi Eze', registrationNumber: 'KS/26/005', gender: 'Female', dateOfBirth: '2010-03-26', guardianName: 'Chika Eze', guardianPhone: '0803 555 2005' },
]

function fromRow(row: StudentRow): StudentRecord {
  return {
    id: row.id,
    schoolId: row.school_id,
    fullName: row.full_name,
    registrationNumber: row.registration_number,
    gender: row.gender,
    dateOfBirth: row.date_of_birth,
    passportPath: row.passport_path,
    guardianName: row.guardian_details?.name ?? '',
    guardianPhone: row.guardian_details?.phone ?? '',
    guardianEmail: row.guardian_details?.email ?? '',
    contactPhone: row.contact_details?.phone ?? '',
    contactEmail: row.contact_details?.email ?? '',
    classArmId: row.class_arm_id,
    classLabel: row.class_arms ? `${row.class_arms.classes?.name ?? ''} · ${row.class_arms.name}` : 'Not placed',
    academicSessionId: row.academic_session_id,
    academicTermId: null,
    academicSessionLabel: row.academic_sessions?.name ?? 'Not assigned',
    status: row.status === 'withdrawn' ? 'inactive' : row.status,
    pathway: row.pathway,
    createdAt: row.created_at,
  }
}

function readDemoStudents(): StudentRecord[] {
  if (typeof window === 'undefined') return realisticDemoStudents
  const stored = window.localStorage.getItem(demoKey)
  if (!stored) return realisticDemoStudents
  try {
    const records = JSON.parse(stored) as StudentRecord[]
    const migrated = records.map((record) => {
      const index = seededDemoStudents.findIndex((seed) => seed.id === record.id && seed.fullName === record.fullName)
      return index < 0 ? record : { ...record, fullName: demoStudentNames[index][0], registrationNumber: demoStudentNames[index][1], guardianName: demoStudentNames[index][2], guardianPhone: demoStudentNames[index][3] }
    })
    const untouchedSeedOnly = migrated.length === 3 && migrated.every((record, index) => record.id === realisticDemoStudents[index].id && records[index].fullName === seededDemoStudents[index].fullName)
    const result = untouchedSeedOnly ? realisticDemoStudents : migrated
    if (result !== records) writeDemoStudents(result)
    return result
  } catch {
    window.localStorage.removeItem(demoKey)
    return realisticDemoStudents
  }
}

function writeDemoStudents(students: StudentRecord[]) {
  if (typeof window !== 'undefined') window.localStorage.setItem(demoKey, JSON.stringify(students))
}

function readDemoPathwayHistory(): StudentPathwayHistory[] {
  if (typeof window === 'undefined') return []
  try { return JSON.parse(window.localStorage.getItem(demoPathwayHistoryKey) || '[]') as StudentPathwayHistory[] }
  catch { return [] }
}

export async function listStudents(schoolId: string): Promise<StudentRecord[]> {
  if (demoMode) {
    const [arms, sessions] = await Promise.all([listClassArms(schoolId), listSessions(schoolId)])
    return readDemoStudents().filter((student) => student.schoolId === schoolId).map((student) => {
      const arm = arms.find((item) => item.id === student.classArmId)
      return { ...student, classLabel: arm ? `${arm.className} · ${arm.armName}` : student.classLabel, academicSessionLabel: sessions.find((item) => item.id === student.academicSessionId)?.name ?? student.academicSessionLabel }
    })
  }

  const client = requireSupabase()
  const { data, error } = await client
    .from('students')
    .select('id, school_id, full_name, registration_number, gender, date_of_birth, passport_path, guardian_details, contact_details, class_arm_id, academic_session_id, status, pathway, created_at, class_arms(name, classes(name)), academic_sessions(name)')
    .eq('school_id', schoolId)
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data as unknown as StudentRow[]).map(fromRow)
}

export async function saveStudent(schoolId: string, input: StudentInput, studentId?: string): Promise<StudentRecord> {
  if (demoMode) {
    const students = readDemoStudents()
    const duplicate = students.some((student) => student.schoolId === schoolId && student.registrationNumber.toLowerCase() === input.registrationNumber.trim().toLowerCase() && student.id !== studentId)
    if (duplicate) throw new Error('That registration number is already used by this school.')
    const existing = students.find((student) => student.id === studentId)
    const saved: StudentRecord = {
      ...input,
      id: existing?.id ?? `demo-${crypto.randomUUID()}`,
      schoolId,
      fullName: input.fullName.trim(),
      registrationNumber: input.registrationNumber.trim(),
      classLabel: input.classArmId ? input.classArmId : 'Not placed',
      academicSessionLabel: input.academicSessionId ? input.academicSessionId : 'Not assigned',
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    }
    writeDemoStudents(existing ? students.map((student) => student.id === existing.id ? saved : student) : [saved, ...students])
    return saved
  }

  if (input.pathway === 'commerce') throw new Error('Commerce pathway is enabled in the local demo. The production school schema must be updated before this pathway can be saved.')
  const client = requireSupabase()
  const values = {
    school_id: schoolId,
    full_name: input.fullName.trim(),
    registration_number: input.registrationNumber.trim(),
    gender: input.gender,
    date_of_birth: input.dateOfBirth || null,
    passport_path: input.passportPath,
    guardian_details: { name: input.guardianName, phone: input.guardianPhone, email: input.guardianEmail },
    contact_details: { phone: input.contactPhone, email: input.contactEmail },
    class_arm_id: input.classArmId,
    academic_session_id: input.academicSessionId,
    status: input.status,
    pathway: input.pathway,
  }
  const { pathway: _pathway, ...updateValues } = values
  const query = studentId
    ? client.from('students').update(updateValues).eq('school_id', schoolId).eq('id', studentId)
    : client.from('students').insert(values)
  const { data, error } = await query.select('id, school_id, full_name, registration_number, gender, date_of_birth, passport_path, guardian_details, contact_details, class_arm_id, academic_session_id, status, pathway, created_at').single()
  if (error) throw error
  return fromRow(data as unknown as StudentRow)
}

export async function listStudentPathwayHistory(schoolId: string, studentId: string): Promise<StudentPathwayHistory[]> {
  if (demoMode) {
    return readDemoPathwayHistory().filter((item) => item.schoolId === schoolId && item.studentId === studentId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }
  const { data, error } = await requireSupabase().from('student_pathway_history')
    .select('id, school_id, student_id, previous_pathway, new_pathway, effective_on, reason, created_at')
    .eq('school_id', schoolId).eq('student_id', studentId).order('created_at', { ascending: false }).limit(20)
  if (error) throw error
  return (data ?? []).map((row) => {
    const record = row as unknown as { id: string; school_id: string; student_id: string; previous_pathway: string | null; new_pathway: SubjectPathway; effective_on: string; reason: string; created_at: string }
    return { id: record.id, schoolId: record.school_id, studentId: record.student_id, previousPathway: record.previous_pathway, newPathway: record.new_pathway, effectiveOn: record.effective_on, reason: record.reason, createdAt: record.created_at }
  })
}

export async function changeStudentPathway(schoolId: string, studentId: string, pathway: SubjectPathway, effectiveOn: string, reason: string): Promise<void> {
  if (demoMode) {
    const students = readDemoStudents()
    const student = students.find((item) => item.id === studentId && item.schoolId === schoolId)
    if (!student) throw new Error('The student record was not found in this school.')
    const arms = await listClassArms(schoolId)
    const className = arms.find((arm) => arm.id === student.classArmId)?.className ?? student.classLabel
    const validationError = validatePathwayChange(className, pathway, reason)
    if (validationError) throw new Error(validationError)
    if (student.pathway === pathway) throw new Error(`This student is already on the ${pathway} pathway.`)
    const history = readDemoPathwayHistory()
    const entry: StudentPathwayHistory = {
      id: `demo-pathway-change-${crypto.randomUUID()}`, schoolId, studentId,
      previousPathway: student.pathway, newPathway: pathway, effectiveOn,
      reason: reason.trim(), createdAt: new Date().toISOString(),
    }
    writeDemoStudents(students.map((item) => item.id === studentId ? { ...item, pathway } : item))
    window.localStorage.setItem(demoPathwayHistoryKey, JSON.stringify([entry, ...history]))
    return
  }
  const validationError = validatePathwayChange('SS', pathway, reason)
  if (validationError) throw new Error(validationError)
  if (pathway === 'commerce') throw new Error('Commerce pathway is enabled in the local demo. The production school schema must be updated before this pathway can be saved.')
  const { error } = await requireSupabase().rpc('change_student_pathway', {
    p_school_id: schoolId,
    p_student_id: studentId,
    p_new_pathway: pathway,
    p_effective_on: effectiveOn || null,
    p_reason: reason.trim(),
  })
  if (error) throw error
}
