import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../dashboard/DashboardPage'
import { listStaff, type StaffRecord } from '../../lib/staffRepository'
import { createTeacherAssignment, listClassArms, listSessions, listSubjects, listTeacherAssignments, type ClassArmOption, type SessionOption, type SubjectOption, type TeacherAssignmentOption } from '../../lib/schoolCatalog'

type Props = { schoolId: string; canManage: boolean }
export function TeacherAssignmentsPage({ schoolId, canManage }: Props) {
  const [assignments, setAssignments] = useState<TeacherAssignmentOption[]>([])
  const [teachers, setTeachers] = useState<StaffRecord[]>([])
  const [arms, setArms] = useState<ClassArmOption[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [teacherId, setTeacherId] = useState('')
  const [armId, setArmId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [sessionId, setSessionId] = useState('')

  async function refresh() {
    setLoading(true); setError('')
    try {
      const [assignmentRows, staffRows, armRows, subjectRows, sessionRows] = await Promise.all([listTeacherAssignments(schoolId), listStaff(schoolId), listClassArms(schoolId), listSubjects(schoolId), listSessions(schoolId)])
      setAssignments(assignmentRows); setTeachers(staffRows.filter((item) => item.isTeacher && item.status === 'active')); setArms(armRows); setSubjects(subjectRows.filter((item) => item.isActive)); setSessions(sessionRows)
      setTeacherId((current) => current || staffRows.find((item) => item.isTeacher && item.status === 'active')?.id || '')
      setArmId((current) => current || armRows[0]?.id || ''); setSubjectId((current) => current || subjectRows.find((item) => item.isActive)?.id || ''); setSessionId((current) => current || sessionRows.find((item) => item.isCurrent)?.id || '')
    } catch { setError('Teacher assignments and academic options could not be loaded. Check your school permissions.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [schoolId])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!canManage) return
    setSaving(true); setError('')
    try { await createTeacherAssignment(schoolId, { staffId: teacherId, classArmId: armId, subjectId, sessionId }); setOpen(false); await refresh() }
    catch (caught) { const message = caught instanceof Error ? caught.message : 'The assignment could not be saved.'; setError(message.includes('duplicate') || message.includes('already exists') ? 'This teacher already has this subject assignment for the selected class and session.' : message) }
    finally { setSaving(false) }
  }

  return <div className="page-content"><PageIntro kicker="TEACHING WORKLOAD" title="Teacher assignments" subtitle="Assign active teachers to a class arm, subject and academic session." action={canManage ? <button className="button button-primary" onClick={() => { setError(''); setOpen(true) }}><Icon name="plus" size={16} /> Assign teacher</button> : undefined} />
    {error && !open && <div className="notice notice-error" role="alert">{error} <button className="text-button" onClick={() => void refresh()}>Retry</button></div>}
    <section className="panel data-panel"><div className="panel-header"><div><h2>Teacher workload</h2><p>Assignments are limited to this school.</p></div><button className="icon-button" aria-label="Refresh assignments" onClick={() => void refresh()}><Icon name="history" size={16} /></button></div>{loading ? <div className="table-loading"><span className="spinner" /> Loading teacher assignments.</div> : assignments.length === 0 ? <div className="table-empty"><span className="empty-icon"><Icon name="clipboard" size={22} /></span><h3>No teacher assignments yet</h3><p>Assign an active teacher to a subject and class arm for an academic session.</p>{canManage && <button className="button button-secondary" onClick={() => setOpen(true)}>Create first assignment</button>}</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Teacher</th><th>Class & arm</th><th>Subject</th><th>Session</th><th>Status</th></tr></thead><tbody>{assignments.map((item) => <tr key={item.id}><td><div className="student-cell"><span className="student-avatar">{item.teacherName.split(/\s+/).slice(0,2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{item.teacherName}</strong><small>Teacher</small></span></div></td><td>{item.classLabel}</td><td>{item.subjectName}</td><td>{item.sessionName}</td><td><span className={`status-tag ${item.isActive ? 'status-active' : 'status-inactive'}`}><i />{item.isActive ? 'Active' : 'Inactive'}</span></td></tr>)}</tbody></table></div>}</section>
    {open && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}><section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-assignment-title"><div className="modal-heading"><div><p className="section-kicker">TEACHER WORKLOAD</p><h2 id="teacher-assignment-title">Assign teacher</h2><p>Select one active teacher, class arm, subject and session.</p></div><button className="icon-button" aria-label="Close form" onClick={() => setOpen(false)}><Icon name="close" size={18} /></button></div><form className="student-form" onSubmit={submit}><div className="form-grid"><label className="field field-wide"><span>Teacher <b>*</b></span><select required value={teacherId} onChange={(event) => setTeacherId(event.target.value)}><option value="">Select teacher</option>{teachers.map((item) => <option key={item.id} value={item.id}>{item.fullName} · {item.employeeNumber}</option>)}</select></label><label className="field"><span>Class arm <b>*</b></span><select required value={armId} onChange={(event) => setArmId(event.target.value)}><option value="">Select class arm</option>{arms.map((item) => <option key={item.id} value={item.id}>{item.className} · {item.armName}</option>)}</select></label><label className="field"><span>Subject <b>*</b></span><select required value={subjectId} onChange={(event) => setSubjectId(event.target.value)}><option value="">Select subject</option>{subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="field field-wide"><span>Academic session <b>*</b></span><select required value={sessionId} onChange={(event) => setSessionId(event.target.value)}><option value="">Select session</option>{sessions.map((item) => <option key={item.id} value={item.id}>{item.name}{item.isCurrent ? ' · Current' : ''}</option>)}</select></label></div>{error && <div className="notice notice-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setOpen(false)}>Cancel</button><button className="button button-primary" disabled={saving || !teachers.length || !arms.length || !subjects.length || !sessions.length}>{saving ? 'Saving…' : 'Save assignment'}</button></div></form></section></div>}
  </div>
}
