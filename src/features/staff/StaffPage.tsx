import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../../components/PageIntro'
import { listStaff, saveStaff, type StaffInput, type StaffRecord, type StaffStatus } from '../../lib/staffRepository'
import { listStaffAccess, setDemoStaffAccess, type StaffAccessRecord } from '../../lib/staffAccessRepository'
import { demoMode } from '../../lib/supabase'

const blank: StaffInput = { fullName: '', employeeNumber: '', jobTitle: '', department: '', qualifications: '', specialization: '', status: 'active', isTeacher: false }
type Props = { schoolId: string; canManage: boolean; onNavigate: (path: string) => void }

export function StaffPage({ schoolId, canManage, onNavigate }: Props) {
  const [records, setRecords] = useState<StaffRecord[]>([])
  const [access, setAccess] = useState<StaffAccessRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'teachers' | 'staff'>('all')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<StaffRecord | null>(null)
  const [form, setForm] = useState<StaffInput>(blank)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')

  async function refresh() {
    setLoading(true); setError('')
    try { const [staffRows, accessRows] = await Promise.all([listStaff(schoolId), Promise.resolve(listStaffAccess())]); setRecords(staffRows); setAccess(accessRows) }
    catch { setError('Staff records could not be loaded. Check your school connection and permissions.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [schoolId])
  const filtered = useMemo(() => records.filter((record) => (filter === 'all' || (filter === 'teachers' ? record.isTeacher : !record.isTeacher)) && `${record.fullName} ${record.employeeNumber} ${record.department}`.toLowerCase().includes(search.trim().toLowerCase())), [records, filter, search])

  function startCreate() { setEditing(null); setForm(blank); setOpen(true); setError('') }
  function startEdit(record: StaffRecord) { setEditing(record); const { id: _id, schoolId: _schoolId, createdAt: _createdAt, ...values } = record; setForm(values); setOpen(true); setError('') }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!canManage) return
    setSaving(true); setError('')
    try { await saveStaff(schoolId, form, editing?.id); await refresh(); setOpen(false); setToast(editing ? 'Staff profile updated.' : 'Staff member registered.'); window.setTimeout(() => setToast(''), 3000) }
    catch (caught) { const message = caught instanceof Error ? caught.message : 'Staff record could not be saved.'; setError(message.includes('duplicate') || message.includes('already in use') ? 'That employee number is already in use at this school.' : message) }
    finally { setSaving(false) }
  }
  function changeAccess(record: StaffRecord) {
    const current = access.find((item) => item.staffId === record.id)
    const status = current?.status === 'enabled' ? 'revoked' : 'enabled'
    const username = current?.username ?? `${record.employeeNumber.toLowerCase().replace(/[^a-z0-9]/g, '')}@ks-demo.local`
    if (!demoMode) { setError('Teacher sign-in provisioning requires a server-side Supabase Auth function.'); return }
    try {
      const updated = setDemoStaffAccess(record.id, username, status)
      setAccess((items) => items.some((item) => item.staffId === record.id) ? items.map((item) => item.staffId === record.id ? updated : item) : [updated, ...items])
      setToast(status === 'enabled' ? `Local demo access enabled for ${record.fullName}. No password was created or stored.` : `Local demo access revoked for ${record.fullName}.`)
      window.setTimeout(() => setToast(''), 3800)
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Teacher access could not be updated.') }
  }

  return <div className="page-content">
    <PageIntro kicker="PEOPLE & STAFF" title="Staff and teachers" subtitle="Manage staff profiles, teacher sign-in access and teaching responsibilities for this school." action={canManage && <div className="page-action-pair"><button className="button button-secondary" onClick={() => onNavigate('/school/teacher-assignments')}><Icon name="clipboard" size={15} /> Subjects & classes</button><button className="button button-primary" onClick={startCreate}><Icon name="plus" size={16} /> Register staff</button></div>} />
    <div className="student-summary-row"><div className="student-summary"><span className="summary-symbol green"><Icon name="users" size={17} /></span><div><small>All staff</small><strong>{loading ? '—' : records.length}</strong></div></div><div className="student-summary"><span className="summary-symbol blue"><Icon name="book" size={17} /></span><div><small>Teachers</small><strong>{loading ? '—' : records.filter((item) => item.isTeacher).length}</strong></div></div><div className="student-summary"><span className="summary-symbol amber"><Icon name="briefcase" size={17} /></span><div><small>Active staff</small><strong>{loading ? '—' : records.filter((item) => item.status === 'active').length}</strong></div></div></div>
    <section className="panel data-panel"><div className="panel-header students-header"><div><h2>Staff directory</h2><p>School-scoped employee records</p></div><div className="table-tools"><label className="search-field"><Icon name="search" size={16} /><span className="sr-only">Search staff</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or employee no." /></label><label className="filter-field"><Icon name="filter" size={15} /><span className="sr-only">Filter staff</span><select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">All staff</option><option value="teachers">Teachers</option><option value="staff">Administrative staff</option></select></label></div></div>
    {error && !open && <div className="notice notice-error" role="alert">{error} <button className="text-button" onClick={() => void refresh()}>Try again</button></div>}
    {loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading staff records.</div> : filtered.length === 0 ? <div className="table-empty"><span className="empty-icon"><Icon name="briefcase" size={22} /></span><h3>{records.length ? 'No staff match your search' : 'No staff registered yet'}</h3><p>{records.length ? 'Try another name or filter.' : 'Register the school’s first staff profile to start the directory.'}</p>{canManage && !records.length && <button className="button button-secondary" onClick={startCreate}>Register first staff member</button>}</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Staff member</th><th>Employee no.</th><th>Department</th><th>Qualification / specialisation</th><th>Employment</th><th>Teacher portal access</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((record) => { const portal = access.find((item) => item.staffId === record.id); return <tr key={record.id}><td><div className="student-cell"><span className="student-avatar">{record.fullName.split(/\s+/).slice(0,2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{record.fullName}</strong><small>{record.isTeacher ? 'Teacher' : record.jobTitle}</small></span></div></td><td><span className="registration-code">{record.employeeNumber}</span></td><td>{record.department || '—'}</td><td>{[record.qualifications, record.specialization].filter(Boolean).join(' · ') || '—'}</td><td><span className={`status-tag ${record.status === 'active' ? 'status-active' : 'status-inactive'}`}><i />{record.status.replace('_', ' ')}</span></td><td>{record.isTeacher ? <div className="teacher-access-cell">{portal?.status === 'enabled' ? <><span className="status-tag status-active"><i />Enabled</span><small>{portal.username}</small></> : <span className={`status-tag ${portal?.status === 'revoked' ? 'status-restricted' : 'status-inactive'}`}><i />{portal?.status === 'revoked' ? 'Revoked' : 'Not enabled'}</span>}{canManage && <button disabled={!demoMode} title={demoMode ? 'Local preview access only' : 'A server-side Auth function is required'} className={`button ${portal?.status === 'enabled' ? 'button-danger-quiet' : 'button-secondary'} button-small`} onClick={() => changeAccess(record)}>{portal?.status === 'enabled' ? 'Revoke' : demoMode ? 'Enable demo access' : 'Provisioning required'}</button>}</div> : <span className="text-muted">Not a teacher account</span>}</td><td>{canManage && <button className="icon-button row-action" aria-label={`Edit ${record.fullName}`} onClick={() => startEdit(record)}><Icon name="report" size={16} /></button>}</td></tr> })}</tbody></table></div>}
    <div className="table-footer"><span>{filtered.length} of {records.length} staff records</span><span>{demoMode ? 'Demo access does not create passwords or send invitations.' : 'Teacher invitations and password resets require a server-side Supabase Auth function.'}</span></div></section>
    {open && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}><section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="staff-form-title"><div className="modal-heading"><div><p className="section-kicker">STAFF RECORD</p><h2 id="staff-form-title">{editing ? 'Edit staff profile' : 'Register staff'}</h2><p>Employee numbers must be unique within this school.</p></div><button className="icon-button" onClick={() => setOpen(false)} aria-label="Close form"><Icon name="close" size={18} /></button></div><form className="student-form" onSubmit={submit}><div className="form-grid"><label className="field field-wide"><span>Full name <b>*</b></span><input autoFocus required maxLength={160} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} /></label><label className="field"><span>Employee number <b>*</b></span><input required maxLength={40} value={form.employeeNumber} onChange={(event) => setForm({ ...form, employeeNumber: event.target.value })} /></label><label className="field"><span>Job title <b>*</b></span><input required maxLength={120} value={form.jobTitle} onChange={(event) => setForm({ ...form, jobTitle: event.target.value })} /></label><label className="field"><span>Department</span><input maxLength={120} value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /></label><label className="field"><span>Qualifications</span><input maxLength={240} value={form.qualifications} onChange={(event) => setForm({ ...form, qualifications: event.target.value })} /></label><label className="field"><span>Specialisation</span><input maxLength={160} value={form.specialization} onChange={(event) => setForm({ ...form, specialization: event.target.value })} /></label><label className="field"><span>Staff status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as StaffStatus })}><option value="active">Active</option><option value="inactive">Inactive</option><option value="on_leave">On leave</option></select></label><label className="check-field"><input type="checkbox" checked={form.isTeacher} onChange={(event) => setForm({ ...form, isTeacher: event.target.checked })} /><span>Teacher profile</span></label></div>{error && <div className="notice notice-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setOpen(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Register staff'}</button></div></form></section></div>}
    {toast && <div className="toast" role="status"><Icon name="check" size={17} />{toast}</div>}
  </div>
}
