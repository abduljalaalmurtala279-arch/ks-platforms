import { demoMode, requireSupabase } from './supabase'

export type StudentStatus = 'active' | 'inactive' | 'withdrawn'
export type StudentPathway = 'general' | 'science' | 'arts' | null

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

const seededDemoStudents: StudentRecord[] = [
  { id: 'demo-student-001', schoolId: 'demo-school', fullName: 'Demo Learner 001', registrationNumber: 'KS-DEMO-001', gender: 'Female', dateOfBirth: '2011-04-12', passportPath: null, guardianName: 'Demo Guardian 001', guardianPhone: '0800 000 0001', guardianEmail: '', contactPhone: '', contactEmail: '', classArmId: 'demo-arm-jss2a', classLabel: 'JSS 2 · A', academicSessionId: 'demo-session', academicSessionLabel: '2026/2027', status: 'active', pathway: 'general', createdAt: '2026-05-18T09:00:00.000Z' },
  { id: 'demo-student-002', schoolId: 'demo-school', fullName: 'Demo Learner 002', registrationNumber: 'KS-DEMO-002', gender: 'Male', dateOfBirth: '2010-10-23', passportPath: null, guardianName: 'Demo Guardian 002', guardianPhone: '0800 000 0002', guardianEmail: '', contactPhone: '', contactEmail: '', classArmId: 'demo-arm-ss1b', classLabel: 'SS 1 · B', academicSessionId: 'demo-session', academicSessionLabel: '2026/2027', status: 'active', pathway: 'science', createdAt: '2026-05-19T09:00:00.000Z' },
  { id: 'demo-student-003', schoolId: 'demo-school', fullName: 'Demo Learner 003', registrationNumber: 'KS-DEMO-003', gender: 'Female', dateOfBirth: '2010-07-02', passportPath: null, guardianName: 'Demo Guardian 003', guardianPhone: '0800 000 0003', guardianEmail: '', contactPhone: '', contactEmail: '', classArmId: 'demo-arm-ss2a', classLabel: 'SS 2 · A', academicSessionId: 'demo-session', academicSessionLabel: '2026/2027', status: 'active', pathway: 'arts', createdAt: '2026-05-20T09:00:00.000Z' },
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
    academicSessionLabel: row.academic_sessions?.name ?? 'Not assigned',
    status: row.status,
    pathway: row.pathway,
    createdAt: row.created_at,
  }
}

function readDemoStudents(): StudentRecord[] {
  if (typeof window === 'undefined') return seededDemoStudents
  const stored = window.localStorage.getItem(demoKey)
  if (!stored) return seededDemoStudents
  try {
    return JSON.parse(stored) as StudentRecord[]
  } catch {
    window.localStorage.removeItem(demoKey)
    return seededDemoStudents
  }
}

function writeDemoStudents(students: StudentRecord[]) {
  if (typeof window !== 'undefined') window.localStorage.setItem(demoKey, JSON.stringify(students))
}

export async function listStudents(schoolId: string): Promise<StudentRecord[]> {
  if (demoMode) return readDemoStudents().filter((student) => student.schoolId === schoolId)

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
