import { demoMode, requireSupabase } from './supabase'

export type StaffStatus = 'active' | 'inactive' | 'on_leave'
export type StaffRecord = {
  id: string; schoolId: string; fullName: string; employeeNumber: string; jobTitle: string; department: string
  qualifications: string; specialization: string; status: StaffStatus; isTeacher: boolean; createdAt: string; loginUsername: string; phoneNumber: string; userId: string | null
}
export type StaffInput = Omit<StaffRecord, 'id' | 'schoolId' | 'createdAt' | 'userId'>

const demoKey = 'ks.demo.staff.v1'
const initialDemoStaff: StaffRecord[] = [
  { id: 'demo-staff-001', schoolId: 'demo-school', fullName: 'Demo Staff 001', employeeNumber: 'KS-STAFF-001', jobTitle: 'Mathematics Teacher', department: 'Mathematics', qualifications: 'B.Ed.', specialization: 'Mathematics', status: 'active', isTeacher: true, loginUsername: 'tunde.teacher', phoneNumber: '08000000001', userId: null, createdAt: '2026-05-01T09:00:00.000Z' },
  { id: 'demo-staff-002', schoolId: 'demo-school', fullName: 'Demo Staff 002', employeeNumber: 'KS-STAFF-002', jobTitle: 'Administrative Officer', department: 'Administration', qualifications: '', specialization: '', status: 'active', isTeacher: false, loginUsername: '', phoneNumber: '', userId: null, createdAt: '2026-05-04T09:00:00.000Z' },
]
const realisticDemoStaff: StaffRecord[] = [
  { ...initialDemoStaff[0], fullName: 'Tunde Balogun', employeeNumber: 'KS/STAFF/001', jobTitle: 'Mathematics Teacher' },
  { ...initialDemoStaff[1], fullName: 'Aisha Bello', employeeNumber: 'KS/STAFF/002', jobTitle: 'Principal', department: 'School Leadership', isTeacher: false },
  { ...initialDemoStaff[0], id: 'demo-staff-003', fullName: 'Chinedu Okoro', employeeNumber: 'KS/STAFF/003', jobTitle: 'Biology Teacher', department: 'Science', specialization: 'Biology' },
  { ...initialDemoStaff[0], id: 'demo-staff-004', fullName: 'Grace Eze', employeeNumber: 'KS/STAFF/004', jobTitle: 'Civic Education Teacher', department: 'Humanities', specialization: 'Civic Education' },
  { ...initialDemoStaff[0], id: 'demo-staff-005', fullName: 'Ibrahim Musa', employeeNumber: 'KS/STAFF/005', jobTitle: 'Vice Principal', department: 'School Leadership', isTeacher: false, specialization: '' },
  { ...initialDemoStaff[1], id: 'demo-staff-006', fullName: 'Maryam Usman', employeeNumber: 'KS/STAFF/006', jobTitle: 'Bursar', department: 'Finance', isTeacher: false },
  { ...initialDemoStaff[1], id: 'demo-staff-007', fullName: 'Daniel Nwosu', employeeNumber: 'KS/STAFF/007', jobTitle: 'Administrative Officer', department: 'Administration', isTeacher: false },
  { ...initialDemoStaff[0], id: 'demo-staff-008', fullName: 'Fatima Ahmed', employeeNumber: 'KS/STAFF/008', jobTitle: 'English Language Teacher', department: 'Languages', specialization: 'English Language' },
]
type StaffRow = { id: string; school_id: string; user_id: string | null; full_name: string; employee_number: string; job_title: string; department: string | null; qualifications: string | null; specialization: string | null; employment_status: StaffStatus; is_teacher: boolean; created_at: string; login_username: string | null; phone_number: string | null }

function readDemo(): StaffRecord[] {
  if (typeof window === 'undefined') return realisticDemoStaff
  try {
    const stored = window.localStorage.getItem(demoKey)
    if (!stored) return realisticDemoStaff
    const records = JSON.parse(stored) as StaffRecord[]
    const untouchedSeedOnly = records.length === 2 && records.every((record, index) => record.id === initialDemoStaff[index].id && record.fullName === initialDemoStaff[index].fullName)
    const migrated = records.map((record) => {
      const seed = initialDemoStaff.find((item) => item.id === record.id && item.fullName === record.fullName)
      const replacement = realisticDemoStaff.find((item) => item.id === record.id)
      return seed && replacement ? { ...record, fullName: replacement.fullName, employeeNumber: replacement.employeeNumber, jobTitle: replacement.jobTitle } : record
    })
    const result = untouchedSeedOnly ? realisticDemoStaff : migrated
    writeDemo(result)
    return result
  } catch { return realisticDemoStaff }
}
function writeDemo(records: StaffRecord[]) { if (typeof window !== 'undefined') window.localStorage.setItem(demoKey, JSON.stringify(records)) }
function fromRow(row: StaffRow): StaffRecord { return { id: row.id, schoolId: row.school_id, fullName: row.full_name, employeeNumber: row.employee_number, jobTitle: row.job_title, department: row.department ?? '', qualifications: row.qualifications ?? '', specialization: row.specialization ?? '', status: row.employment_status, isTeacher: row.is_teacher, createdAt: row.created_at, loginUsername: row.login_username ?? '', phoneNumber: row.phone_number ?? '', userId: row.user_id } }

export async function listStaff(schoolId: string): Promise<StaffRecord[]> {
  if (demoMode) return readDemo().filter((item) => item.schoolId === schoolId)
  const { data, error } = await requireSupabase().from('staff').select('id, school_id, user_id, full_name, employee_number, job_title, department, qualifications, specialization, employment_status, is_teacher, created_at, login_username, phone_number').eq('school_id', schoolId).order('full_name').limit(500)
  if (error) throw error
  return (data ?? []).map((row) => fromRow(row as unknown as StaffRow))
}

export async function saveStaff(schoolId: string, input: StaffInput, id?: string): Promise<string> {
  const normalized = { ...input, fullName: input.fullName.trim(), employeeNumber: input.employeeNumber.trim().toUpperCase(), jobTitle: input.jobTitle.trim() }
  if (demoMode) {
    const records = readDemo()
    if (records.some((item) => item.schoolId === schoolId && item.employeeNumber.toLowerCase() === normalized.employeeNumber.toLowerCase() && item.id !== id)) throw new Error('That staff number is already in use at this school.')
    const current = records.find((item) => item.id === id)
    const saved = { ...normalized, id: current?.id ?? `demo-staff-${crypto.randomUUID()}`, schoolId, userId: current?.userId ?? null, createdAt: current?.createdAt ?? new Date().toISOString() }
    writeDemo(current ? records.map((item) => item.id === current.id ? saved : item) : [saved, ...records])
    return saved.id
  }
  const values = { school_id: schoolId, full_name: normalized.fullName, employee_number: normalized.employeeNumber, job_title: normalized.jobTitle, department: normalized.department || null, qualifications: normalized.qualifications || null, specialization: normalized.specialization || null, employment_status: normalized.status, is_teacher: normalized.isTeacher, login_username: normalized.loginUsername.trim().toLowerCase() || null, phone_number: normalized.phoneNumber.trim() || null }
  const client = requireSupabase()
  const result = id ? await client.from('staff').update(values).eq('school_id', schoolId).eq('id', id).select('id').single() : await client.from('staff').insert(values).select('id').single()
  const error = result.error
  if (error) throw error
  return result.data.id as string
}

export async function manageTeacherAccess(input: { action: 'provision' | 'reset' | 'revoke'; schoolId: string; staffId: string; username?: string; password?: string }) {
  const client = requireSupabase()
  const { data, error } = await client.functions.invoke('staff-access', { body: { action: input.action, school_id: input.schoolId, staff_id: input.staffId, username: input.username, password: input.password } })
  if (error) throw error
  if (data?.error) throw new Error(String(data.error))
  return data as { ok: true; username?: string }
}

export async function listRemoteTeacherAccess(schoolId: string) {
  const { data, error } = await requireSupabase().functions.invoke('staff-access', { body: { action: 'list', school_id: schoolId } })
  if (error) throw error
  if (data?.error) throw new Error(String(data.error))
  return (data?.records ?? []) as Array<{ staffId: string; username: string; status: 'enabled' | 'revoked'; updatedAt: string }>
}
