import { demoMode, requireSupabase } from './supabase'

export type StaffStatus = 'active' | 'inactive' | 'on_leave'
export type StaffRecord = {
  id: string; schoolId: string; fullName: string; employeeNumber: string; jobTitle: string; department: string
  qualifications: string; specialization: string; status: StaffStatus; isTeacher: boolean; createdAt: string
}
export type StaffInput = Omit<StaffRecord, 'id' | 'schoolId' | 'createdAt'>

const demoKey = 'ks.demo.staff.v1'
const initialDemoStaff: StaffRecord[] = [
  { id: 'demo-staff-001', schoolId: 'demo-school', fullName: 'Demo Staff 001', employeeNumber: 'KS-STAFF-001', jobTitle: 'Mathematics Teacher', department: 'Mathematics', qualifications: 'B.Ed.', specialization: 'Mathematics', status: 'active', isTeacher: true, createdAt: '2026-05-01T09:00:00.000Z' },
  { id: 'demo-staff-002', schoolId: 'demo-school', fullName: 'Demo Staff 002', employeeNumber: 'KS-STAFF-002', jobTitle: 'Administrative Officer', department: 'Administration', qualifications: '', specialization: '', status: 'active', isTeacher: false, createdAt: '2026-05-04T09:00:00.000Z' },
]
type StaffRow = { id: string; school_id: string; full_name: string; employee_number: string; job_title: string; department: string | null; qualifications: string | null; specialization: string | null; employment_status: StaffStatus; is_teacher: boolean; created_at: string }

function readDemo(): StaffRecord[] {
  if (typeof window === 'undefined') return initialDemoStaff
  try { const stored = window.localStorage.getItem(demoKey); return stored ? JSON.parse(stored) as StaffRecord[] : initialDemoStaff }
  catch { return initialDemoStaff }
}
function writeDemo(records: StaffRecord[]) { if (typeof window !== 'undefined') window.localStorage.setItem(demoKey, JSON.stringify(records)) }
function fromRow(row: StaffRow): StaffRecord { return { id: row.id, schoolId: row.school_id, fullName: row.full_name, employeeNumber: row.employee_number, jobTitle: row.job_title, department: row.department ?? '', qualifications: row.qualifications ?? '', specialization: row.specialization ?? '', status: row.employment_status, isTeacher: row.is_teacher, createdAt: row.created_at } }

export async function listStaff(schoolId: string): Promise<StaffRecord[]> {
  if (demoMode) return readDemo().filter((item) => item.schoolId === schoolId)
  const { data, error } = await requireSupabase().from('staff').select('id, school_id, full_name, employee_number, job_title, department, qualifications, specialization, employment_status, is_teacher, created_at').eq('school_id', schoolId).order('full_name').limit(500)
  if (error) throw error
  return (data ?? []).map((row) => fromRow(row as unknown as StaffRow))
}

export async function saveStaff(schoolId: string, input: StaffInput, id?: string): Promise<void> {
  const normalized = { ...input, fullName: input.fullName.trim(), employeeNumber: input.employeeNumber.trim().toUpperCase(), jobTitle: input.jobTitle.trim() }
  if (demoMode) {
    const records = readDemo()
    if (records.some((item) => item.schoolId === schoolId && item.employeeNumber.toLowerCase() === normalized.employeeNumber.toLowerCase() && item.id !== id)) throw new Error('That staff number is already in use at this school.')
    const current = records.find((item) => item.id === id)
    const saved = { ...normalized, id: current?.id ?? `demo-staff-${crypto.randomUUID()}`, schoolId, createdAt: current?.createdAt ?? new Date().toISOString() }
    writeDemo(current ? records.map((item) => item.id === current.id ? saved : item) : [saved, ...records])
    return
  }
  const values = { school_id: schoolId, full_name: normalized.fullName, employee_number: normalized.employeeNumber, job_title: normalized.jobTitle, department: normalized.department || null, qualifications: normalized.qualifications || null, specialization: normalized.specialization || null, employment_status: normalized.status, is_teacher: normalized.isTeacher }
  const client = requireSupabase()
  const { error } = id ? await client.from('staff').update(values).eq('school_id', schoolId).eq('id', id) : await client.from('staff').insert(values)
  if (error) throw error
}
