import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../../components/PageIntro'
import { listStaff, type StaffRecord } from '../../lib/staffRepository'
import { createTeacherAssignments, listClassArms, listClasses, listSessions, listSubjects, listTeacherAssignments, type ClassArmOption, type SessionOption, type SubjectOption, type TeacherAssignmentOption } from '../../lib/schoolCatalog'
import { listSubjectAllocations } from '../../lib/subjectAllocationRepository'
import { demoMode } from '../../lib/supabase'

type Props = { schoolId: string; canManage: boolean }
export function TeacherAssignmentsPage({ schoolId, canManage }: Props) {
  const [assignments, setAssignments] = useState<TeacherAssignmentOption[]>([])
  const [teachers, setTeachers] = useState<StaffRecord[]>([])
  const [arms, setArms] = useState<ClassArmOption[]>([])
  const [classes, setClasses] = useState<Awaited<ReturnType<typeof listClasses>>>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [allocations, setAllocations] = useState<Awaited<ReturnType<typeof listSubjectAllocations>>>([])
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [teacherId, setTeacherId] = useState('')
  const [armId, setArmId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [assignmentType, setAssignmentType] = useState<'subject' | 'master'>('subject')

  async function refresh() {
    setLoading(true); setError('')
    try {
      const [assignmentRows, staffRows, armRows, classRows, subjectRows, sessionRows, allocationRows] = await Promise.all([listTeacherAssignments(schoolId), listStaff(schoolId), listClassArms(schoolId), listClasses(schoolId), listSubjects(schoolId), listSessions(schoolId), listSubjectAllocations(schoolId)])
      setAssignments(assignmentRows); setTeachers(staffRows.filter((item) => item.isTeacher && item.status === 'active')); setArms(armRows); setClasses(classRows); setSubjects(subjectRows.filter((item) => item.isActive)); setSessions(sessionRows); setAllocations(allocationRows)
      setTeacherId((current) => current || staffRows.find((item) => item.isTeacher && item.status === 'active')?.id || '')
      setArmId((current) => current || armRows[0]?.id || ''); setSubjectId((current) => current || subjectRows.find((item) => item.isActive)?.id || ''); setSessionId((current) => current || sessionRows.find((item) => item.isCurrent)?.id || '')
    } catch { setError('Teacher assignments and academic options could not be loaded. Check your school permissions.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [schoolId])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!canManage) return
    const selectedArm = arms.find((item) => item.id === armId)
    const selectedClass = selectedArm?.className ?? ''
    const selectedClassId = classes.find((item) => item.name === selectedClass)?.id
    const offeredSubjectIds = new Set(allocations.filter((item) => item.classId === selectedClassId).map((item) => item.subjectId))
    const offeredSubjects = subjects.filter((subject) => offeredSubjectIds.has(subject.id))
    if (!offeredSubjects.length) { setError(`Allocate subjects to ${selectedClass} before assigning its teacher.`); return }
    setSaving(true); setError('')
    try {
      const scopedSubjects = assignmentType === 'master' ? offeredSubjects : offeredSubjects.filter((subject) => subject.id === subjectId)
      await createTeacherAssignments(schoolId, scopedSubjects.map((subject) => ({ staffId: teacherId, classArmId: armId, subjectId: subject.id, sessionId })))
      setOpen(false); await refresh()
    }
    catch (caught) { const message = caught instanceof Error ? caught.message : 'The assignment could not be saved.'; setError(message.includes('duplicate') || message.includes('already exists') ? 'This teacher already has this subject assignment for the selected class and session.' : message) }
    finally { setSaving(false) }
  }

  const grouped = [...assignments.reduce((map, item) => { const key = `${item.staffId}:${item.classArmId}:${item.sessionId}`; const current = map.get(key) ?? { ...item, subjectNames: [], subjectIds: new Set<string>() }; current.subjectNames.push(item.subjectName); current.subjectIds.add(item.subjectId); map.set(key, current); return map }, new Map<string, TeacherAssignmentOption & { subjectNames: string[]; subjectIds: Set<string> }>()).values()]
  const selectedArm = arms.find((arm) => arm.id === armId)
  const selectedClassId = classes.find((schoolClass) => schoolClass.name === selectedArm?.className)?.id
  return <div className="page-content"><PageIntro kicker="TEACHING WORKLOAD" title="Teacher assignments" subtitle="Control the classes and subjects each teacher can view and submit marks for." action={canManage ? <button className="button button-primary" onClick={() => { setError(''); setOpen(true) }}><Icon name="plus" size={16} /> Assign teacher</button> : undefined} />
    {demoMode && <div className="notice notice-soft" role="status">Teacher scopes are local demonstration assignments. Production permissions remain enforced by Supabase Row Level Security.</div>}
    {error && !open && <div className="notice notice-error" role="alert">{error} <button className="text-button" onClick={() => void refresh()}>Retry</button></div>}
    <section className="panel data-panel"><div className="panel-header"><div><h2>Teacher access by class</h2><p>Teachers can only see the students and class subjects listed in their assignment.</p></div><button className="icon-button" aria-label="Refresh assignments" onClick={() => void refresh()}><Icon name="history" size={16} /></button></div>{loading ? <div className="table-loading"><span className="spinner" /> Loading teacher assignments.</div> : grouped.length === 0 ? <div className="table-empty"><span className="empty-icon"><Icon name="clipboard" size={22} /></span><h3>No teacher assignments yet</h3><p>Assign a subject teacher or a class teacher for early years and primary, or a master teacher for JSS and SS.</p>{canManage && <button className="button button-secondary" onClick={() => setOpen(true)}>Create first assignment</button>}</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Teacher</th><th>Class & arm</th><th>Subject access</th><th>Session</th><th>Role</th></tr></thead><tbody>{grouped.map((item) => { const rowArm = arms.find((arm) => arm.id === item.classArmId); const rowClassId = classes.find((schoolClass) => schoolClass.name === rowArm?.className)?.id; const classSubjectCount = allocations.filter((allocation) => allocation.classId === rowClassId).length; const master = classSubjectCount > 0 && item.subjectIds.size >= classSubjectCount; return <tr key={`${item.staffId}:${item.classArmId}:${item.sessionId}`}><td><div className="student-cell"><span className="student-avatar">{item.teacherName.split(/\s+/).slice(0,2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{item.teacherName}</strong><small>Teacher</small></span></div></td><td>{item.classLabel}</td><td>{master ? `All ${item.subjectIds.size} allocated subjects` : item.subjectNames.join(', ')}</td><td>{item.sessionName}</td><td><span className={`status-tag ${master ? 'status-approved' : 'status-trial'}`}>{master ? /^(JSS|SS)/i.test(rowArm?.className ?? '') ? 'Master teacher' : 'Class teacher' : 'Subject teacher'}</span></td></tr> })}</tbody></table></div>}</section>
    {open && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}><section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-assignment-title"><div className="modal-heading"><div><p className="section-kicker">TEACHER WORKLOAD</p><h2 id="teacher-assignment-title">Assign teacher</h2><p>Assign one subject, all allocated class subjects, or a whole class teaching role.</p></div><button className="icon-button" aria-label="Close form" onClick={() => setOpen(false)}><Icon name="close" size={18} /></button></div><form className="student-form" onSubmit={submit}><div className="form-grid"><label className="field field-wide"><span>Teacher <b>*</b></span><select required value={teacherId} onChange={(event) => setTeacherId(event.target.value)}><option value="">Select teacher</option>{teachers.map((item) => <option key={item.id} value={item.id}>{item.fullName} · {item.employeeNumber}</option>)}</select></label><label className="field field-wide"><span>Teacher scope <b>*</b></span><select value={assignmentType} onChange={(event) => setAssignmentType(event.target.value as typeof assignmentType)}><option value="subject">Subject teacher · selected subject only</option><option value="master">All-subject class teacher / master teacher</option></select></label><label className="field"><span>Class arm <b>*</b></span><select required value={armId} onChange={(event) => setArmId(event.target.value)}><option value="">Select class arm</option>{arms.map((item) => <option key={item.id} value={item.id}>{item.className} · {item.armName}</option>)}</select></label>{assignmentType === 'subject' && <label className="field"><span>Subject <b>*</b></span><select required value={subjectId} onChange={(event) => setSubjectId(event.target.value)}><option value="">Select allocated subject</option>{subjects.filter((item) => allocations.some((allocation) => allocation.classId === selectedClassId && allocation.subjectId === item.id)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}<label className="field field-wide"><span>Academic session <b>*</b></span><select required value={sessionId} onChange={(event) => setSessionId(event.target.value)}><option value="">Select session</option>{sessions.map((item) => <option key={item.id} value={item.id}>{item.name}{item.isCurrent ? ' · Current' : ''}</option>)}</select></label></div>{error && <div className="notice notice-error" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setOpen(false)}>Cancel</button><button className="button button-primary" disabled={saving || !teachers.length || !arms.length || !subjects.length || !sessions.length}>{saving ? 'Saving…' : assignmentType === 'master' ? 'Assign class subjects' : 'Save assignment'}</button></div></form></section></div>}
  </div>
}
