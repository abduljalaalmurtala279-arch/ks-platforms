import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../../components/PageIntro'
import { listRemoteTeacherAccess, listStaff, manageTeacherAccess, saveStaff, type StaffInput, type StaffRecord, type StaffStatus } from '../../lib/staffRepository'
import { listStaffAccess, setDemoStaffAccess, type StaffAccessRecord } from '../../lib/staffAccessRepository'
import { createTeacherAssignments, listClassArms, listClasses, listSessions, listSubjects, type ClassArmOption, type SessionOption, type SubjectOption } from '../../lib/schoolCatalog'
import { listSubjectAllocations } from '../../lib/subjectAllocationRepository'
import { demoMode } from '../../lib/supabase'

const blank: StaffInput = { fullName: '', employeeNumber: '', jobTitle: '', department: '', qualifications: '', specialization: '', status: 'active', isTeacher: false, loginUsername: '', phoneNumber: '' }
type Props = { schoolId: string; canManage: boolean; onNavigate: (path: string) => void }

export function StaffPage({ schoolId, canManage, onNavigate }: Props) {
  const [records, setRecords] = useState<StaffRecord[]>([])
  const [classArms, setClassArms] = useState<ClassArmOption[]>([])
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [allocations, setAllocations] = useState<Awaited<ReturnType<typeof listSubjectAllocations>>>([])
  const [access, setAccess] = useState<StaffAccessRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'teachers' | 'staff'>('all')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<StaffRecord | null>(null)
  const [form, setForm] = useState<StaffInput>(blank)
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [classTeacherArms, setClassTeacherArms] = useState<string[]>([])
  const [subjectTeacherArms, setSubjectTeacherArms] = useState<string[]>([])
  const [subjectIds, setSubjectIds] = useState<string[]>([])
  const [assignmentSessionId, setAssignmentSessionId] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')

  async function refresh() {
    setLoading(true); setError('')
    try {
      const [staffRows, armRows, classRows, subjectRows, sessionRows, allocationRows] = await Promise.all([listStaff(schoolId), listClassArms(schoolId), listClasses(schoolId), listSubjects(schoolId), listSessions(schoolId), listSubjectAllocations(schoolId)])
      let accessRows = listStaffAccess()
      if (!demoMode) accessRows = await listRemoteTeacherAccess(schoolId)
      setRecords(staffRows); setAccess(accessRows); setClassArms(armRows); setClasses(classRows.map(({ id, name }) => ({ id, name }))); setSubjects(subjectRows.filter((item) => item.isActive)); setSessions(sessionRows); setAllocations(allocationRows)
      setAssignmentSessionId((current) => current || sessionRows.find((item) => item.isCurrent)?.id || sessionRows[0]?.id || '')
    }
    catch { setError('Staff records could not be loaded. Check your school connection and permissions.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [schoolId])
  const filtered = useMemo(() => records.filter((record) => (filter === 'all' || (filter === 'teachers' ? record.isTeacher : !record.isTeacher)) && `${record.fullName} ${record.employeeNumber} ${record.department}`.toLowerCase().includes(search.trim().toLowerCase())), [records, filter, search])

  function startCreate(asTeacher = false) { setEditing(null); setForm({ ...blank, isTeacher: asTeacher }); setTemporaryPassword(''); setShowPassword(false); setClassTeacherArms([]); setSubjectTeacherArms([]); setSubjectIds([]); setOpen(true); setError('') }
  function startEdit(record: StaffRecord) { setEditing(record); const { id: _id, schoolId: _schoolId, createdAt: _createdAt, ...values } = record; setForm(values); setTemporaryPassword(''); setShowPassword(false); setClassTeacherArms([]); setSubjectTeacherArms([]); setSubjectIds([]); setOpen(true); setError('') }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!canManage) return
    setSaving(true); setError('')
    try {
      const staffId = await saveStaff(schoolId, form, editing?.id)
      if (form.isTeacher && form.loginUsername.trim() && temporaryPassword) {
        if (demoMode) setDemoStaffAccess(staffId, form.loginUsername, 'enabled')
        else await manageTeacherAccess({ action: editing?.loginUsername ? 'reset' : 'provision', schoolId, staffId, username: form.loginUsername, password: temporaryPassword })
      }
      if (form.isTeacher && assignmentSessionId && (classTeacherArms.length || subjectTeacherArms.length)) {
        const rows: Array<{ staffId: string; classArmId: string; subjectId: string; sessionId: string }> = []
        const classNameForArm = (armId: string) => classArms.find((arm) => arm.id === armId)?.className
        const classIdForArm = (armId: string) => classes.find((schoolClass) => schoolClass.name === classNameForArm(armId))?.id
        for (const armId of classTeacherArms) {
          const offered = allocations.filter((allocation) => allocation.classId === classIdForArm(armId)).map((allocation) => allocation.subjectId)
          for (const subjectId of offered) rows.push({ staffId, classArmId: armId, subjectId, sessionId: assignmentSessionId })
        }
        for (const armId of subjectTeacherArms) {
          const offered = new Set(allocations.filter((allocation) => allocation.classId === classIdForArm(armId)).map((allocation) => allocation.subjectId))
          for (const subjectId of subjectIds) if (offered.has(subjectId)) rows.push({ staffId, classArmId: armId, subjectId, sessionId: assignmentSessionId })
        }
        const uniqueRows = [...new Map(rows.map((row) => [`${row.classArmId}:${row.subjectId}`, row])).values()]
        if (uniqueRows.length) await createTeacherAssignments(schoolId, uniqueRows)
      }
      await refresh(); setOpen(false); setTemporaryPassword(''); setToast(editing ? 'Staff profile updated.' : 'Staff member registered.'); window.setTimeout(() => setToast(''), 3000)
    }
    catch (caught) { const message = caught instanceof Error ? caught.message : 'Staff record could not be saved.'; setError(message.includes('duplicate') || message.includes('already in use') ? 'That employee number is already in use at this school.' : message) }
    finally { setSaving(false) }
  }
  async function changeAccess(record: StaffRecord) {
    const current = access.find((item) => item.staffId === record.id)
    const status = current?.status === 'enabled' ? 'revoked' : 'enabled'
    const username = current?.username ?? `${record.employeeNumber.toLowerCase().replace(/[^a-z0-9]/g, '')}@ks-demo.local`
    if (!demoMode) {
      if (status === 'revoked') {
        void manageTeacherAccess({ action: 'revoke', schoolId, staffId: record.id }).then(() => { setToast(`Access revoked for ${record.fullName}.`); window.setTimeout(() => setToast(''), 3200); return refresh() }).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'Teacher access could not be revoked.'))
        return
      }
      const password = window.prompt(status === 'enabled' ? `Create a temporary password for ${record.fullName} (at least 10 characters):` : `Set a new password to reactivate ${record.fullName} (at least 10 characters):`)
      if (!password) return
      try { await manageTeacherAccess({ action: 'provision', schoolId, staffId: record.id, username: record.loginUsername, password }); await refresh(); setToast('Teacher access created or password reset.'); window.setTimeout(() => setToast(''), 3200) }
      catch (caught) { setError(caught instanceof Error ? caught.message : 'Teacher access could not be updated.') }
      return
    }
    try {
      const updated = setDemoStaffAccess(record.id, username, status)
      setAccess((items) => items.some((item) => item.staffId === record.id) ? items.map((item) => item.staffId === record.id ? updated : item) : [updated, ...items])
      setToast(status === 'enabled' ? `Local demo access enabled for ${record.fullName}. No password was created or stored.` : `Local demo access revoked for ${record.fullName}.`)
      window.setTimeout(() => setToast(''), 3800)
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Teacher access could not be updated.') }
  }

  return <div className="page-content">
    <PageIntro kicker="PEOPLE & STAFF" title="Staff and teachers" subtitle="Manage staff profiles, teacher sign-in access and teaching responsibilities for this school." action={canManage && <div className="page-action-pair"><button className="button button-secondary" onClick={() => onNavigate('/school/teacher-assignments')}><Icon name="clipboard" size={15} /> Subjects & classes</button><button className="button button-secondary" onClick={() => startCreate(false)}><Icon name="plus" size={16} /> Register staff</button><button className="button button-primary" onClick={() => startCreate(true)}><Icon name="plus" size={16} /> Register teacher</button></div>} />
    <div className="student-summary-row"><div className="student-summary"><span className="summary-symbol green"><Icon name="users" size={17} /></span><div><small>All staff</small><strong>{loading ? '—' : records.length}</strong></div></div><div className="student-summary"><span className="summary-symbol blue"><Icon name="book" size={17} /></span><div><small>Teachers</small><strong>{loading ? '—' : records.filter((item) => item.isTeacher).length}</strong></div></div><div className="student-summary"><span className="summary-symbol amber"><Icon name="briefcase" size={17} /></span><div><small>Active staff</small><strong>{loading ? '—' : records.filter((item) => item.status === 'active').length}</strong></div></div></div>
    <section className="panel data-panel"><div className="panel-header students-header"><div><h2>Staff directory</h2><p>School-scoped employee records</p></div><div className="table-tools"><label className="search-field"><Icon name="search" size={16} /><span className="sr-only">Search staff</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or employee no." /></label><label className="filter-field"><Icon name="filter" size={15} /><span className="sr-only">Filter staff</span><select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="all">All staff</option><option value="teachers">Teachers</option><option value="staff">Administrative staff</option></select></label></div></div>
    {error && !open && <div className="notice notice-error" role="alert">{error} <button className="text-button" onClick={() => void refresh()}>Try again</button></div>}
    {loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading staff records.</div> : filtered.length === 0 ? <div className="table-empty"><span className="empty-icon"><Icon name="briefcase" size={22} /></span><h3>{records.length ? 'No staff match your search' : 'No staff registered yet'}</h3><p>{records.length ? 'Try another name or filter.' : 'Register the school’s first staff profile to start the directory.'}</p>{canManage && !records.length && <button className="button button-secondary" onClick={() => startCreate()}>Register first staff member</button>}</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Staff member</th><th>Employee no.</th><th>Job title</th><th>Staff status</th><th>Teacher username / access</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((record) => { const portal = access.find((item) => item.staffId === record.id); return <tr key={record.id}><td><div className="student-cell"><span className="student-avatar">{record.fullName.split(/\s+/).slice(0,2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{record.fullName}</strong><small>{record.isTeacher ? 'Teacher' : record.jobTitle}</small></span></div></td><td><span className="registration-code">{record.employeeNumber}</span></td><td>{record.jobTitle}</td><td><span className={`status-tag ${record.status === 'active' ? 'status-active' : 'status-inactive'}`}><i />{record.status.replace('_', ' ')}</span></td><td>{record.isTeacher ? <div className="teacher-access-cell">{portal?.status === 'enabled' ? <><span className="status-tag status-active"><i />Enabled</span><small>{portal.username}</small></> : <span className={`status-tag ${portal?.status === 'revoked' ? 'status-restricted' : 'status-inactive'}`}><i />{portal?.status === 'revoked' ? 'Revoked' : 'Not enabled'}</span>}{canManage && <button disabled={!demoMode} title={demoMode ? 'Local preview access only' : 'A server-side Auth function is required'} className={`button ${portal?.status === 'enabled' ? 'button-danger-quiet' : 'button-secondary'} button-small`} onClick={() => changeAccess(record)}>{portal?.status === 'enabled' ? 'Revoke' : demoMode ? 'Enable demo access' : 'Provisioning required'}</button>}</div> : <span className="text-muted">Not a teacher account</span>}</td><td>{canManage && <button className="icon-button row-action" aria-label={`Edit ${record.fullName}`} onClick={() => startEdit(record)}><Icon name="report" size={16} /></button>}</td></tr> })}</tbody></table></div>}
    <div className="table-footer"><span>{filtered.length} of {records.length} staff records</span><span>{demoMode ? 'Demo access does not create passwords or send invitations.' : 'Teacher invitations and password resets require a server-side Supabase Auth function.'}</span></div></section>
    {open && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}><section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="staff-form-title"><div className="modal-heading"><div><p className="section-kicker">STAFF RECORD</p><h2 id="staff-form-title">{editing ? 'Edit staff profile' : form.isTeacher ? 'Register teacher' : 'Register staff'}</h2><p>Employee numbers must be unique within this school.</p></div><button className="icon-button" onClick={() => setOpen(false)} aria-label="Close form"><Icon name="close" size={18} /></button></div><form className="student-form" onSubmit={submit}><div className="form-grid"><label className="field field-wide"><span>Teacher or staff full name <b>*</b></span><input autoFocus required maxLength={160} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} /></label><label className="field"><span>Employee number <b>*</b></span><input required maxLength={40} value={form.employeeNumber} onChange={(event) => setForm({ ...form, employeeNumber: event.target.value })} /></label><label className="field"><span>Job title <b>*</b></span><input required maxLength={120} value={form.jobTitle} onChange={(event) => setForm({ ...form, jobTitle: event.target.value })} /></label><label className="field"><span>Phone number</span><input type="tel" maxLength={30} value={form.phoneNumber} onChange={(event) => setForm({ ...form, phoneNumber: event.target.value })} /></label><label className="field"><span>Staff status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as StaffStatus })}><option value="active">Active</option><option value="inactive">Inactive</option><option value="on_leave">On leave</option></select></label><label className="check-field"><input type="checkbox" checked={form.isTeacher} onChange={(event) => setForm({ ...form, isTeacher: event.target.checked })} /><span>Teacher account (username and password)</span></label>{form.isTeacher && <><label className="field"><span>Teacher username <b>*</b></span><input required minLength={3} maxLength={32} autoComplete="off" value={form.loginUsername} onChange={(event) => setForm({ ...form, loginUsername: event.target.value.toLowerCase() })} placeholder="e.g. tunde.balogun" /></label><label className="field"><span>{editing?.loginUsername ? 'Reset password (optional)' : 'Create teacher password'}{!editing?.loginUsername && <b> *</b>}</span><div className="password-reveal-field"><input type={showPassword ? 'text' : 'password'} required={!editing?.loginUsername} minLength={10} maxLength={128} autoComplete="new-password" value={temporaryPassword} onChange={(event) => setTemporaryPassword(event.target.value)} /><button type="button" className="password-reveal-button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'} title={showPassword ? 'Hide password' : 'Show password'}><Icon name={showPassword ? 'eye-off' : 'eye'} size={17} /></button></div></label><label className="field field-wide"><span>Class teacher / master teacher access</span><select multiple size={Math.min(Math.max(classArms.length, 3), 6)} value={classTeacherArms} onChange={(event) => setClassTeacherArms(Array.from(event.currentTarget.selectedOptions, (option) => option.value))}>{classArms.map((arm) => <option key={arm.id} value={arm.id}>{arm.className} · {arm.armName}</option>)}</select><small>Every selected class gets all subjects allocated to that class.</small></label><label className="field field-wide"><span>Subject teacher class range</span><select multiple size={Math.min(Math.max(classArms.length, 3), 6)} value={subjectTeacherArms} onChange={(event) => setSubjectTeacherArms(Array.from(event.currentTarget.selectedOptions, (option) => option.value))}>{classArms.map((arm) => <option key={arm.id} value={arm.id}>{arm.className} · {arm.armName}</option>)}</select><small>Choose the class arms where this teacher will have selected subject access.</small></label><label className="field field-wide"><span>Subjects for subject teacher access</span><select multiple size={Math.min(Math.max(subjects.length, 3), 6)} value={subjectIds} onChange={(event) => setSubjectIds(Array.from(event.currentTarget.selectedOptions, (option) => option.value))}>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><label className="field"><span>Assignment academic session</span><select value={assignmentSessionId} onChange={(event) => setAssignmentSessionId(event.target.value)}><option value="">Select session</option>{sessions.map((session) => <option key={session.id} value={session.id}>{session.name}</option>)}</select></label></>}</div>{error && <div className="notice notice-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setOpen(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : form.isTeacher ? 'Register teacher' : 'Register staff'}</button></div></form></section></div>}
    {toast && <div className="toast" role="status"><Icon name="check" size={17} />{toast}</div>}
  </div>
}
