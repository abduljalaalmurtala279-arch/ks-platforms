import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../../components/PageIntro'
import { listClassArms, listSessions, listTeacherAssignments, listTerms, type ClassArmOption, type SessionOption, type TermOption } from '../../lib/schoolCatalog'
import { isSeniorSecondaryClass, type StudentPathwayHistory, type SubjectPathway } from '../../lib/pathway'
import { changeStudentPathway, listStudentPathwayHistory, listStudents, saveStudent, type StudentInput, type StudentPathway, type StudentRecord, type StudentStatus } from '../../lib/studentRepository'
import { demoMode } from '../../lib/supabase'

type Props = { schoolId: string; canManage: boolean; assignedClassLabel?: string; assignedTeacherName?: string }
type Filter = 'all' | StudentStatus

const emptyForm: StudentInput = {
  fullName: '', registrationNumber: '', gender: '', dateOfBirth: null, passportPath: null,
  guardianName: '', guardianPhone: '', guardianEmail: '', contactPhone: '', contactEmail: '',
  classArmId: null, academicSessionId: null, academicTermId: null, status: 'active', pathway: null,
}
const localDateInput = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const sameClass = (left: string, right: string) => left.replace(/[^a-z0-9]/gi, '').toUpperCase() === right.replace(/[^a-z0-9]/gi, '').toUpperCase()

export function StudentsPage({ schoolId, canManage, assignedClassLabel, assignedTeacherName }: Props) {
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [classArms, setClassArms] = useState<ClassArmOption[]>([])
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [terms, setTerms] = useState<TermOption[]>([])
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
  const [pathwayStudent, setPathwayStudent] = useState<StudentRecord | null>(null)
  const [pathwayTarget, setPathwayTarget] = useState<SubjectPathway>('science')
  const [pathwayEffectiveOn, setPathwayEffectiveOn] = useState(localDateInput)
  const [pathwayReason, setPathwayReason] = useState('')
  const [pathwayHistory, setPathwayHistory] = useState<StudentPathwayHistory[]>([])
  const [pathwayHistoryLoading, setPathwayHistoryLoading] = useState(false)
  const [pathwaySaving, setPathwaySaving] = useState(false)
  const [pathwayError, setPathwayError] = useState('')

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const records = await listStudents(schoolId)
      if (assignedTeacherName) {
        const scopes = await listTeacherAssignments(schoolId)
        // The teacher_assignments RLS policy already returns only this signed-in teacher's scopes.
        const assignedClasses = scopes.map((scope) => scope.classLabel)
        setStudents(records.filter((student) => assignedClasses.some((classLabel) => sameClass(student.classLabel, classLabel))))
      } else setStudents(assignedClassLabel ? records.filter((student) => sameClass(student.classLabel, assignedClassLabel)) : records)
    }
    catch { setError('Student records could not be loaded. Check the school connection and your access.') }
    finally { setLoading(false) }
  }

  useEffect(() => {
    let active = true
    void refresh()
    if (!canManage) return () => { active = false }
    Promise.all([listClassArms(schoolId), listSessions(schoolId), listTerms(schoolId), listTeacherAssignments(schoolId)]).then(([arms, academicSessions, academicTerms, assignments]) => {
      if (!active) return
      const assignedArmIds = assignedTeacherName ? new Set(assignments.map((item) => item.classArmId)) : null
      setClassArms(assignedArmIds ? arms.filter((arm) => assignedArmIds.has(arm.id)) : arms)
      setSessions(academicSessions)
      setTerms(academicTerms)
      setCatalogError('')
    }).catch(() => { if (active) setCatalogError('Class arms or academic sessions are not available yet.') })
    return () => { active = false }
  }, [assignedTeacherName, canManage, schoolId])

  const filtered = useMemo(() => students.filter((student) => {
    const matchFilter = filter === 'all' || student.status === filter
    const haystack = `${student.fullName} ${student.registrationNumber} ${student.classLabel}`.toLowerCase()
    return matchFilter && haystack.includes(search.trim().toLowerCase())
  }), [filter, search, students])

  function startCreate() {
    setEditing(null)
    const currentSessionId = sessions.find((session) => session.isCurrent)?.id ?? null
    setForm({ ...emptyForm, academicSessionId: currentSessionId, academicTermId: terms.find((term) => term.sessionId === currentSessionId && term.isCurrent)?.id ?? null })
    setError('')
    setModalOpen(true)
  }

  function startEdit(student: StudentRecord) {
    setEditing(student)
    setForm({ ...student, status: student.status === 'withdrawn' ? 'inactive' : student.status, pathway: isSeniorSecondaryClass(student.classLabel) ? student.pathway ?? 'science' : null })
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
    } finally { setSaving(false) }
  }

  async function startPathwayChange(student: StudentRecord) {
    setPathwayStudent(student)
    setPathwayTarget(student.pathway === 'science' ? 'arts' : 'science')
    setPathwayEffectiveOn(localDateInput())
    setPathwayReason('')
    setPathwayHistory([])
    setPathwayError('')
    setPathwayHistoryLoading(true)
    try { setPathwayHistory(await listStudentPathwayHistory(schoolId, student.id)) }
    catch { setPathwayError('The pathway history could not be loaded. Confirm your permission and the database migration.') }
    finally { setPathwayHistoryLoading(false) }
  }

  async function submitPathwayChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage || !pathwayStudent) return
    setPathwaySaving(true)
    setPathwayError('')
    try {
      await changeStudentPathway(schoolId, pathwayStudent.id, pathwayTarget, pathwayEffectiveOn, pathwayReason)
      await refresh()
      setPathwayStudent(null)
      setToast('Student pathway changed and recorded in pathway history.')
      window.setTimeout(() => setToast(''), 3500)
    } catch (caught) {
      setPathwayError(caught instanceof Error ? caught.message : 'The student pathway could not be changed.')
    } finally { setPathwaySaving(false) }
  }

  const currentSession = sessions.find((session) => session.isCurrent)?.name ?? 'No current session'
  const selectedClassName = classArms.find((arm) => arm.id === form.classArmId)?.className ?? ''
  const seniorPlacement = isSeniorSecondaryClass(selectedClassName)
  const placementTerms = terms.filter((term) => term.sessionId === form.academicSessionId)

  return <div className="page-content">
    <PageIntro kicker="STUDENT MANAGEMENT" title="Students" subtitle="Register learners and maintain their school profiles." action={canManage ? <button className="button button-primary" onClick={startCreate}><Icon name="plus" size={16} /> Register student</button> : undefined} />
    <div className="student-summary-row">
      <div className="student-summary"><span className="summary-symbol green"><Icon name="users" size={17} /></span><div><small>All students</small><strong>{loading ? '-' : students.length.toLocaleString('en-NG')}</strong></div></div>
      <div className="student-summary"><span className="summary-symbol blue"><Icon name="school" size={17} /></span><div><small>Active students</small><strong>{loading ? '-' : students.filter((student) => student.status === 'active').length.toLocaleString('en-NG')}</strong></div></div>
      <div className="student-summary"><span className="summary-symbol amber"><Icon name="calendar" size={17} /></span><div><small>Current session</small><strong className="summary-text">{currentSession}</strong></div></div>
    </div>
    {catalogError && <div className="notice notice-soft" role="status">{catalogError}</div>}
    {demoMode && <div className="notice notice-soft student-demo-note" role="status"><Icon name="info" size={15} />Local demo: student records and pathway changes are stored in this browser only.</div>}
    <section className="panel data-panel">
      <div className="panel-header students-header"><div><h2>Student register</h2><p>School-scoped student records</p></div><div className="table-tools"><label className="search-field"><Icon name="search" size={16} /><span className="sr-only">Search students</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or number" /></label><label className="filter-field"><Icon name="filter" size={15} /><span className="sr-only">Filter by status</span><select value={filter} onChange={(event) => setFilter(event.target.value as Filter)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label></div></div>
      {error && !modalOpen && <div className="notice notice-error" role="alert">{error} <button className="text-button" onClick={() => void refresh()}>Try again</button></div>}
      {loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading student records.</div> : filtered.length === 0 ? <div className="table-empty"><span className="empty-icon"><Icon name="users" size={22} /></span><h3>{students.length === 0 ? 'No students registered yet' : 'No students match your search'}</h3><p>{students.length === 0 ? 'Register a learner to create the first school profile.' : 'Try a different name, registration number or status.'}</p>{canManage && students.length === 0 && <button className="button button-secondary" onClick={startCreate}>Register the first student</button>}</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Student</th><th>Registration no.</th><th>Class & arm</th><th>Subject stream</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((student) => <tr key={student.id}><td><div className="student-cell"><span className="student-avatar">{student.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{student.fullName}</strong><small>{student.gender || 'Gender not set'}{student.dateOfBirth ? ` · ${new Date(`${student.dateOfBirth}T00:00:00`).toLocaleDateString('en-NG')}` : ''}</small></span></div></td><td><span className="registration-code">{student.registrationNumber}</span></td><td>{student.classLabel}</td><td><PathwayTag pathway={student.pathway} /></td><td><span className={`status-tag status-${student.status}`}><i />{student.status}</span></td><td>{canManage && <div className="student-row-actions"><button className="icon-button row-action" aria-label={`Edit ${student.fullName}`} onClick={() => startEdit(student)}><Icon name="report" size={16} /></button>{isSeniorSecondaryClass(student.classLabel) && <button className="icon-button row-action" aria-label={`Change academic pathway for ${student.fullName}`} title="Change academic pathway" onClick={() => void startPathwayChange(student)}><Icon name="book" size={16} /></button>}</div>}</td></tr>)}</tbody></table></div>}
      <div className="table-footer"><span>Showing {loading ? '-' : filtered.length} of {students.length} records</span><span>Registration numbers are unique within each school</span></div>
    </section>

    {modalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false) }}><section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="student-form-title"><div className="modal-heading"><div><p className="section-kicker">STUDENT RECORD</p><h2 id="student-form-title">{editing ? 'Edit student profile' : 'Register a student'}</h2><p>Student data is scoped to this school.</p></div><button className="icon-button" onClick={() => setModalOpen(false)} aria-label="Close form"><Icon name="close" size={18} /></button></div>
      <form onSubmit={submit} className="student-form"><div className="form-section-title">Personal details</div><div className="form-grid"><label className="field field-wide"><span>Full name <b>*</b></span><input autoFocus required maxLength={160} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} placeholder="Enter the student’s full name" /></label><label className="field"><span>Registration number <b>*</b></span><input required maxLength={40} value={form.registrationNumber} onChange={(event) => setForm({ ...form, registrationNumber: event.target.value })} placeholder="e.g. SCH/26/001" /></label><label className="field"><span>Gender</span><select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="">Select</option><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label><label className="field"><span>Date of birth</span><input type="date" value={form.dateOfBirth ?? ''} onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value || null })} /></label><label className="field"><span>Student status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as StudentStatus })}><option value="active">Active</option><option value="inactive">Inactive</option></select></label></div>
      <div className="form-section-title">School placement</div><div className="form-grid"><label className="field"><span>Class & arm</span><select value={form.classArmId ?? ''} onChange={(event) => { const nextArmId = event.target.value || null; const nextClass = classArms.find((arm) => arm.id === nextArmId)?.className ?? ''; setForm({ ...form, classArmId: nextArmId, pathway: isSeniorSecondaryClass(nextClass) ? (form.pathway && form.pathway !== 'general' ? form.pathway : 'science') : null }) }}><option value="">Not placed</option>{classArms.map((arm) => <option key={arm.id} value={arm.id}>{arm.className} · {arm.armName}</option>)}</select></label><label className="field"><span>Academic session</span><select value={form.academicSessionId ?? ''} onChange={(event) => { const nextSession = event.target.value || null; const currentTerm = terms.find((term) => term.sessionId === nextSession && term.isCurrent) ?? terms.find((term) => term.sessionId === nextSession); setForm({ ...form, academicSessionId: nextSession, academicTermId: currentTerm?.id ?? null }) }}><option value="">Not assigned</option>{sessions.map((session) => <option key={session.id} value={session.id}>{session.name}{session.isCurrent ? ' · Current' : ''}</option>)}</select></label>{demoMode && <label className="field"><span>Current school term</span><select value={form.academicTermId ?? ''} onChange={(event) => setForm({ ...form, academicTermId: event.target.value || null })}><option value="">Not assigned</option>{placementTerms.map((term) => <option key={term.id} value={term.id}>{term.name}{term.isCurrent ? ' · Current term' : ''}</option>)}</select><small className="field-help">New students default to the term set as current in Sessions & terms.</small></label>}{seniorPlacement && <label className="field"><span>Senior subject stream <b>*</b></span><select required value={form.pathway && form.pathway !== 'general' ? form.pathway : 'science'} disabled={Boolean(editing)} onChange={(event) => setForm({ ...form, pathway: event.target.value as StudentPathway })}><option value="science">Science</option><option value="arts">Arts</option><option value="commerce" disabled={!demoMode}>Commerce{!demoMode ? ' · schema update required' : ''}</option></select>{editing && <small className="field-help">Use the dated stream-change action to record a student switch.</small>}</label>}</div>      <div className="form-section-title">Guardian & contact</div><div className="form-grid"><label className="field"><span>Guardian name</span><input maxLength={160} value={form.guardianName} onChange={(event) => setForm({ ...form, guardianName: event.target.value })} /></label><label className="field"><span>Guardian phone</span><input type="tel" maxLength={40} value={form.guardianPhone} onChange={(event) => setForm({ ...form, guardianPhone: event.target.value })} /></label><label className="field"><span>Guardian email</span><input type="email" maxLength={254} value={form.guardianEmail} onChange={(event) => setForm({ ...form, guardianEmail: event.target.value })} /></label><label className="field"><span>Student contact phone</span><input type="tel" maxLength={40} value={form.contactPhone} onChange={(event) => setForm({ ...form, contactPhone: event.target.value })} /></label><label className="field field-wide"><span>Student contact email</span><input type="email" maxLength={254} value={form.contactEmail} onChange={(event) => setForm({ ...form, contactEmail: event.target.value })} /></label></div>
      <div className="secure-file-note"><Icon name="folder" size={17} /><span><strong>Passport photo and documents</strong><small>Private file storage and access policies are still being implemented.</small></span></div>
      {error && <div className="notice notice-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModalOpen(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? <><span className="spinner spinner-light" /> Saving…</> : <><Icon name={editing ? 'check' : 'plus'} size={16} />{editing ? 'Save changes' : 'Register student'}</>}</button></div></form>
      </section></div>}

    {pathwayStudent && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pathwaySaving) setPathwayStudent(null) }}><section className="student-modal pathway-modal" role="dialog" aria-modal="true" aria-labelledby="pathway-title"><div className="modal-heading"><div><p className="section-kicker">SENIOR SUBJECT STREAM</p><h2 id="pathway-title">Change senior subject stream</h2><p>{pathwayStudent.fullName} · {pathwayStudent.classLabel}</p></div><button className="icon-button" onClick={() => setPathwayStudent(null)} aria-label="Close pathway change" disabled={pathwaySaving}><Icon name="close" size={18} /></button></div><form className="student-form" onSubmit={submitPathwayChange}><div className="notice notice-soft pathway-notice"><Icon name="info" size={15} />The stream change is recorded with its effective date and reason.</div>{demoMode && <div className="notice notice-soft pathway-notice" role="status">Local demo only: this change and its history are stored in this browser, not Supabase.</div>}<div className="form-grid"><label className="field"><span>Current pathway</span><input readOnly value={studentPathwayLabel(pathwayStudent.pathway)} /></label><label className="field"><span>New pathway <b>*</b></span><select value={pathwayTarget} onChange={(event) => setPathwayTarget(event.target.value as SubjectPathway)}><option value="science" disabled={pathwayStudent.pathway === 'science'}>Science</option><option value="arts" disabled={pathwayStudent.pathway === 'arts'}>Arts</option><option value="commerce" disabled={!demoMode || pathwayStudent.pathway === 'commerce'}>Commerce</option></select></label><label className="field"><span>Effective date <b>*</b></span><input type="date" required value={pathwayEffectiveOn} onChange={(event) => setPathwayEffectiveOn(event.target.value)} /></label><label className="field field-wide"><span>Reason for change <b>*</b></span><textarea required minLength={8} maxLength={1000} rows={3} value={pathwayReason} onChange={(event) => setPathwayReason(event.target.value)} placeholder="Record the reason for this pathway change" /></label></div>{pathwayError && <div className="notice notice-error" role="alert">{pathwayError}</div>}<section className="pathway-history"><div><h3>Pathway history</h3><p>Changes are retained as dated records.</p></div>{pathwayHistoryLoading ? <div className="table-loading" role="status"><span className="spinner" /> Loading history.</div> : pathwayHistory.length === 0 ? <p className="pathway-history-empty">No previous pathway changes are recorded.</p> : <ol>{pathwayHistory.map((entry) => <li key={entry.id}><div><strong>{entry.previousPathway ?? 'General'} → {entry.newPathway}</strong><time dateTime={entry.effectiveOn}>{new Date(`${entry.effectiveOn}T00:00:00`).toLocaleDateString('en-NG')}</time></div><p>{entry.reason}</p></li>)}</ol>}</section><div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setPathwayStudent(null)} disabled={pathwaySaving}>Cancel</button><button className="button button-primary" disabled={pathwaySaving || pathwayHistoryLoading}>{pathwaySaving ? <><span className="spinner spinner-light" /> Saving…</> : <><Icon name="check" size={16} /> Record pathway change</>}</button></div></form></section></div>}
    {toast && <div className="toast" role="status"><Icon name="check" size={17} />{toast}</div>}
  </div>
}

function studentPathwayLabel(pathway: StudentPathway) {
  if (!pathway || pathway === 'general') return 'Common subjects'
  return pathway[0].toUpperCase() + pathway.slice(1)
}

function PathwayTag({ pathway }: { pathway: StudentPathway }) {
  if (!pathway || pathway === 'general') return <span className="pathway-tag pathway-shared">Common subjects</span>
  return <span className={`pathway-tag pathway-${pathway}`}>{pathway[0].toUpperCase() + pathway.slice(1)}</span>
}
