import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../dashboard/DashboardPage'
import { listClassArms, listSessions, type ClassArmOption, type SessionOption } from '../../lib/schoolCatalog'
import { listStudents, saveStudent, type StudentInput, type StudentPathway, type StudentRecord, type StudentStatus } from '../../lib/studentRepository'

type Props = { schoolId: string; canManage: boolean }
type Filter = 'all' | StudentStatus

const emptyForm: StudentInput = {
  fullName: '', registrationNumber: '', gender: '', dateOfBirth: null, passportPath: null,
  guardianName: '', guardianPhone: '', guardianEmail: '', contactPhone: '', contactEmail: '',
  classArmId: null, academicSessionId: null, status: 'active', pathway: 'general',
}

export function StudentsPage({ schoolId, canManage }: Props) {
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [classArms, setClassArms] = useState<ClassArmOption[]>([])
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [loading, setLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<StudentRecord | null>(null)
  const [form, setForm] = useState<StudentInput>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      setStudents(await listStudents(schoolId))
    } catch {
      setError('Student records could not be loaded. Check the school connection and your access.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    void refresh()
    Promise.all([listClassArms(schoolId), listSessions(schoolId)]).then(([arms, academicSessions]) => {
      if (!active) return
      setClassArms(arms)
      setSessions(academicSessions)
      setCatalogError('')
    }).catch(() => { if (active) setCatalogError('Class arms or academic sessions are not available yet.') })
    return () => { active = false }
  }, [schoolId])

  const filtered = useMemo(() => students.filter((student) => {
    const matchFilter = filter === 'all' || student.status === filter
    const haystack = `${student.fullName} ${student.registrationNumber} ${student.classLabel}`.toLowerCase()
    return matchFilter && haystack.includes(search.trim().toLowerCase())
  }), [filter, search, students])

  function startCreate() {
    setEditing(null)
    setForm({ ...emptyForm, academicSessionId: sessions.find((session) => session.isCurrent)?.id ?? null })
    setError('')
    setModalOpen(true)
  }

  function startEdit(student: StudentRecord) {
    setEditing(student)
    setForm({ ...student })
    setError('')
    setModalOpen(true)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage) return
    setError('')
    setSaving(true)
    try {
      await saveStudent(schoolId, form, editing?.id)
      await refresh()
      setModalOpen(false)
      setToast(editing ? 'Student profile updated.' : 'Student registered successfully.')
      window.setTimeout(() => setToast(''), 3200)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'The student could not be saved.'
      setError(message.includes('duplicate') || message.includes('already used') ? 'That registration number is already in use at this school.' : message)
    } finally {
      setSaving(false)
    }
  }

  const currentSession = sessions.find((session) => session.isCurrent)?.name ?? 'No current session'

  return <div className="page-content">
    <PageIntro kicker="STUDENT MANAGEMENT" title="Students" subtitle="Register learners and maintain their school profiles." action={canManage ? <button className="button button-primary" onClick={startCreate}><Icon name="plus" size={16} /> Register student</button> : undefined} />
    <div className="student-summary-row">
      <div className="student-summary"><span className="summary-symbol green"><Icon name="users" size={17} /></span><div><small>All students</small><strong>{loading ? '—' : students.length.toLocaleString('en-NG')}</strong></div></div>
      <div className="student-summary"><span className="summary-symbol blue"><Icon name="school" size={17} /></span><div><small>Active students</small><strong>{loading ? '—' : students.filter((student) => student.status === 'active').length.toLocaleString('en-NG')}</strong></div></div>
      <div className="student-summary"><span className="summary-symbol amber"><Icon name="calendar" size={17} /></span><div><small>Current session</small><strong className="summary-text">{currentSession}</strong></div></div>
    </div>
    {catalogError && <div className="notice notice-soft" role="status">{catalogError}</div>}
    <section className="panel data-panel">
      <div className="panel-header students-header"><div><h2>Student register</h2><p>School-scoped student records</p></div><div className="table-tools"><label className="search-field"><Icon name="search" size={16} /><span className="sr-only">Search students</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or number" /></label><label className="filter-field"><Icon name="filter" size={15} /><span className="sr-only">Filter by status</span><select value={filter} onChange={(event) => setFilter(event.target.value as Filter)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="withdrawn">Withdrawn</option></select></label></div></div>
      {error && !modalOpen && <div className="notice notice-error" role="alert">{error} <button className="text-button" onClick={() => void refresh()}>Try again</button></div>}
      {loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading student records…</div> : filtered.length === 0 ? <div className="table-empty"><span className="empty-icon"><Icon name="users" size={22} /></span><h3>{students.length === 0 ? 'No students registered yet' : 'No students match your search'}</h3><p>{students.length === 0 ? 'Register a learner to create the first school profile.' : 'Try a different name, registration number or status.'}</p>{canManage && students.length === 0 && <button className="button button-secondary" onClick={startCreate}>Register the first student</button>}</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Student</th><th>Registration no.</th><th>Class & arm</th><th>Pathway</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((student) => <tr key={student.id}><td><div className="student-cell"><span className="student-avatar">{student.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{student.fullName}</strong><small>{student.gender || 'Gender not set'}{student.dateOfBirth ? ` · ${new Date(`${student.dateOfBirth}T00:00:00`).toLocaleDateString('en-NG')}` : ''}</small></span></div></td><td><span className="registration-code">{student.registrationNumber}</span></td><td>{student.classLabel}</td><td><PathwayTag pathway={student.pathway} /></td><td><span className={`status-tag status-${student.status}`}><i />{student.status}</span></td><td>{canManage && <button className="icon-button row-action" aria-label={`Edit ${student.fullName}`} onClick={() => startEdit(student)}><Icon name="report" size={16} /></button>}</td></tr>)}</tbody></table></div>}
      <div className="table-footer"><span>Showing {loading ? '—' : filtered.length} of {students.length} records</span><span>Registration numbers are unique within each school</span></div>
    </section>

    {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false) }}><section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="student-form-title"><div className="modal-heading"><div><p className="section-kicker">STUDENT RECORD</p><h2 id="student-form-title">{editing ? 'Edit student profile' : 'Register a student'}</h2><p>Student data is scoped to this school.</p></div><button className="icon-button" onClick={() => setModalOpen(false)} aria-label="Close form"><Icon name="close" size={18} /></button></div>
      <form onSubmit={submit} className="student-form"><div className="form-section-title">Personal details</div><div className="form-grid"><label className="field field-wide"><span>Full name <b>*</b></span><input autoFocus required maxLength={160} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} placeholder="Enter the student’s full name" /></label><label className="field"><span>Registration number <b>*</b></span><input required maxLength={40} value={form.registrationNumber} onChange={(event) => setForm({ ...form, registrationNumber: event.target.value })} placeholder="e.g. SCH/26/001" /></label><label className="field"><span>Gender</span><select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="">Select</option><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label><label className="field"><span>Date of birth</span><input type="date" value={form.dateOfBirth ?? ''} onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value || null })} /></label><label className="field"><span>Student status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as StudentStatus })}><option value="active">Active</option><option value="inactive">Inactive</option><option value="withdrawn">Withdrawn</option></select></label></div>
      <div className="form-section-title">School placement</div><div className="form-grid"><label className="field"><span>Class & arm</span><select value={form.classArmId ?? ''} onChange={(event) => setForm({ ...form, classArmId: event.target.value || null })}><option value="">Not placed</option>{classArms.map((arm) => <option key={arm.id} value={arm.id}>{arm.className} · {arm.armName}</option>)}</select></label><label className="field"><span>Academic session</span><select value={form.academicSessionId ?? ''} onChange={(event) => setForm({ ...form, academicSessionId: event.target.value || null })}><option value="">Not assigned</option>{sessions.map((session) => <option key={session.id} value={session.id}>{session.name}{session.isCurrent ? ' · Current' : ''}</option>)}</select></label><label className="field"><span>Academic pathway</span><select value={form.pathway ?? 'general'} disabled={Boolean(editing)} onChange={(event) => setForm({ ...form, pathway: event.target.value as StudentPathway })}><option value="general">General / JSS</option><option value="science">Science</option><option value="arts">Arts</option></select>{editing && <small className="field-help">Pathway changes use a separate audited workflow.</small>}</label></div>
      <div className="form-section-title">Guardian & contact</div><div className="form-grid"><label className="field"><span>Guardian name</span><input maxLength={160} value={form.guardianName} onChange={(event) => setForm({ ...form, guardianName: event.target.value })} /></label><label className="field"><span>Guardian phone</span><input type="tel" maxLength={40} value={form.guardianPhone} onChange={(event) => setForm({ ...form, guardianPhone: event.target.value })} /></label><label className="field"><span>Guardian email</span><input type="email" maxLength={254} value={form.guardianEmail} onChange={(event) => setForm({ ...form, guardianEmail: event.target.value })} /></label><label className="field"><span>Student contact phone</span><input type="tel" maxLength={40} value={form.contactPhone} onChange={(event) => setForm({ ...form, contactPhone: event.target.value })} /></label><label className="field field-wide"><span>Student contact email</span><input type="email" maxLength={254} value={form.contactEmail} onChange={(event) => setForm({ ...form, contactEmail: event.target.value })} /></label></div>
      <div className="secure-file-note"><Icon name="folder" size={17} /><span><strong>Passport photo and documents</strong><small>Secure private file storage is being added with the school document access policies.</small></span></div>
      {error && <div className="notice notice-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModalOpen(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? <><span className="spinner spinner-light" /> Saving…</> : <><Icon name={editing ? 'check' : 'plus'} size={16} />{editing ? 'Save changes' : 'Register student'}</>}</button></div></form>
      </section></div>}
    {toast && <div className="toast" role="status"><Icon name="check" size={17} />{toast}</div>}
  </div>
}

function PathwayTag({ pathway }: { pathway: StudentPathway }) {
  const value = pathway ?? 'general'
  return <span className={`pathway-tag pathway-${value}`}>{value === 'general' ? 'General' : value[0].toUpperCase() + value.slice(1)}</span>
}
