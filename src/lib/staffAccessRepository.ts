import { demoMode } from './supabase'

export type StaffAccessStatus = 'enabled' | 'revoked'
export type StaffAccessRecord = { staffId: string; username: string; status: StaffAccessStatus; updatedAt: string }
const key = 'ks.demo.staff-access.v1'

function read(): StaffAccessRecord[] {
  if (typeof window === 'undefined') return []
  try { return JSON.parse(window.localStorage.getItem(key) || '[]') as StaffAccessRecord[] }
  catch { return [] }
}

function write(records: StaffAccessRecord[]) {
  if (typeof window !== 'undefined') window.localStorage.setItem(key, JSON.stringify(records))
}

export function listStaffAccess(): StaffAccessRecord[] { return read() }

export function setDemoStaffAccess(staffId: string, username: string, status: StaffAccessStatus): StaffAccessRecord {
  if (!demoMode) throw new Error('Teacher invitations and password management require a server-side Supabase Auth function.')
  const record: StaffAccessRecord = { staffId, username: username.trim(), status, updatedAt: new Date().toISOString() }
  const records = read()
  write(records.some((item) => item.staffId === staffId) ? records.map((item) => item.staffId === staffId ? record : item) : [record, ...records])
  return record
}
