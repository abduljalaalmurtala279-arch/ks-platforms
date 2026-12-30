import { useEffect, useState, type FormEvent } from 'react'
import { PageIntro } from '../../components/PageIntro'
import { requireSupabase } from '../../lib/supabase'
import { listSessions, listTerms, listTeacherAssignments, type SessionOption, type TeacherAssignmentOption, type TermOption } from '../../lib/schoolCatalog'
import { listStudents, type StudentRecord } from '../../lib/studentRepository'

type Props = { schoolId: string; schoolName: string; permissions: string[]; workspace: 'school' | 'student' }
type Scheme = { id: string; academic_session_id: string; term_id: string; class_arm_id: string; name: string }
type Component = { id: string; code: string; name: string; maximum_score: number; sort_order: number }
type Submission = { id: string; teacher_assignment_id: string; term_id: string; assessment_scheme_id: string; status: string; review_note: string | null }
type Score = { student_id: string; component_id: string; score: number }
type SnapshotComponent = { code: string; name: string; maximum_score: number; score: number }
type SnapshotSubject = { subject_id: string; subject_name: string; components: SnapshotComponent[] }
type SnapshotStudent = { student_id: string; full_name: string; registration_number: string; subjects: SnapshotSubject[] }
type PublishedCode = { student_id: string; result_code: string }
type TraitRecord = { student_id: string; trait_code: string; rating: number; teacher_comment: string; principal_comment: string; updated_at: string }
type MasterVersion = { id: string; version: number; status: string; approved_at: string; published_at: string | null }
const greenButton = 'button button-primary button-small'

export function LiveResultsPage({ schoolId, schoolName, permissions, workspace }: Props) {
  const db = requireSupabase()
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [terms, setTerms] = useState<TermOption[]>([])
  const [assignments, setAssignments] = useState<TeacherAssignmentOption[]>([])
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [schemes, setSchemes] = useState<Scheme[]>([])
  const [components, setComponents] = useState<Component[]>([])
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [scores, setScores] = useState<Score[]>([])
  const [sessionId, setSessionId] = useState('')
  const [termId, setTermId] = useState('')
  const [assignmentId, setAssignmentId] = useState('')
  const [managerClassArmId, setManagerClassArmId] = useState('')
  const [termCompleted, setTermCompleted] = useState(false)
  const [schemeId, setSchemeId] = useState('')
  const [resultCode, setResultCode] = useState('')
  const [studentResult, setStudentResult] = useState<Record<string, unknown> | null>(null)
  const [master, setMaster] = useState<Record<string, unknown> | null>(null)
  const [publishedCodes, setPublishedCodes] = useState<PublishedCode[]>([])
  const [traits, setTraits] = useState<TraitRecord[]>([])
  const [masterVersions, setMasterVersions] = useState<MasterVersion[]>([])
  const [traitForm, setTraitForm] = useState({ studentId: '', traitCode: '', rating: '3', teacherComment: '', principalComment: '' })
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [componentMaxima, setComponentMaxima] = useState({ ca1: '20', ca2: '20', exam: '60' })
  const can = (key: string) => permissions.includes(key)
  const managementOnly = workspace === 'school' && (can('results.approve') || can('results.publish')) && !can('results.enter_assigned')
  const filteredTerms = terms.filter((item) => item.sessionId === sessionId)
  const activeAssignments = assignments.filter((item) => item.isActive && item.sessionId === sessionId)
  const managerArms = [...new Map(activeAssignments.map((item) => [item.classArmId, { id: item.classArmId, label: item.classLabel }])).values()]
  const focused = managementOnly ? activeAssignments.find((item) => item.classArmId === (managerClassArmId || managerArms[0]?.id)) : activeAssignments.find((item) => item.id === assignmentId) ?? activeAssignments[0]
  const currentScheme = schemes.find((item) => item.id === schemeId) ?? schemes.find((item) => item.academic_session_id === sessionId && item.term_id === termId && item.class_arm_id === focused?.classArmId)
  const currentSubmission = submissions.find((item) => item.teacher_assignment_id === focused?.id && item.term_id === termId)
  const classStudents = students.filter((item) => item.classArmId === focused?.classArmId && item.status === 'active').sort((a, b) => a.fullName.localeCompare(b.fullName))

  useEffect(() => {
    let active = true
    void (async () => {
      if (workspace === 'student') {
        const { data, error: periodsError } = await db.rpc('get_my_published_result_periods', { p_school_id: schoolId })
        if (periodsError) throw periodsError
        const periods = (data ?? []) as Array<{ session_id: string; session_name: string; term_id: string; term_name: string }>
        const sessionRows: SessionOption[] = [...new Map(periods.map((item) => [item.session_id, { id: item.session_id, name: item.session_name, startsOn: null, endsOn: null, isCurrent: false }])).values()]
        const termRows: TermOption[] = periods.map((item, index) => ({ id: item.term_id, sessionId: item.session_id, sessionName: item.session_name, name: item.term_name, sequence: index + 1, startsOn: null, endsOn: null, isCurrent: index === 0 }))
        if (active) { setSessions(sessionRows); setTerms(termRows); if (sessionRows[0]) setSessionId(sessionRows[0].id) }
        return
      }
      const [sessionRows, termRows, assignmentRows, studentRows] = await Promise.all([listSessions(schoolId), listTerms(schoolId), listTeacherAssignments(schoolId), listStudents(schoolId)])
      if (!active) return
      setSessions(sessionRows); setTerms(termRows); setAssignments(assignmentRows); setStudents(studentRows)
      const current = sessionRows.find((item) => item.isCurrent) ?? sessionRows[0]
      if (current) setSessionId(current.id)
    })().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load school result records.')).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [schoolId, workspace])

  useEffect(() => { const current = filteredTerms.find((item) => item.isCurrent) ?? filteredTerms[0]; setTermId(current?.id ?? '') }, [sessionId, terms])
  useEffect(() => { setAssignmentId(activeAssignments[0]?.id ?? '') }, [sessionId, assignments])
  useEffect(() => { if (!managerArms.some((item) => item.id === managerClassArmId)) setManagerClassArmId(managerArms[0]?.id ?? '') }, [sessionId, assignments, managerClassArmId])

  async function refreshWorkflow() {
    if (!focused || !termId) return
    setError('')
    const [schemeRows, submissionRows, masterRows] = await Promise.all([
      db.from('assessment_schemes').select('id,academic_session_id,term_id,class_arm_id,name').eq('school_id', schoolId).eq('academic_session_id', sessionId).eq('term_id', termId),
      db.from('result_submissions').select('id,teacher_assignment_id,term_id,assessment_scheme_id,status,review_note').eq('school_id', schoolId).eq('term_id', termId),
      db.from('result_master_lists').select('id,version,status,snapshot,approved_at,published_at').eq('school_id', schoolId).eq('academic_session_id', sessionId).eq('term_id', termId).eq('class_arm_id', focused.classArmId).order('version', { ascending: false }).limit(30),
    ])
    const failure = schemeRows.error ?? submissionRows.error ?? masterRows.error
    if (failure) { setError(failure.message); return }
    const nextSchemes = (schemeRows.data ?? []) as Scheme[]
    setSchemes(nextSchemes); setSubmissions((submissionRows.data ?? []) as Submission[])
    const nextScheme = nextSchemes.find((item) => item.class_arm_id === focused.classArmId)
    setSchemeId(nextScheme?.id ?? '')
    if (nextScheme) {
      const { data, error: componentError } = await db.from('assessment_components').select('id,code,name,maximum_score,sort_order').eq('school_id', schoolId).eq('scheme_id', nextScheme.id).order('sort_order')
      if (componentError) setError(componentError.message); else setComponents((data ?? []) as Component[])
    } else setComponents([])
    const versions = (masterRows.data ?? []) as Array<MasterVersion & { snapshot: Record<string, unknown> }>
    setMasterVersions(versions.map(({ id, version, status, approved_at, published_at }) => ({ id, version, status, approved_at, published_at })))
    const latest = versions[0]
    setMaster(latest ? { ...latest.snapshot, version: latest.version, status: latest.status, id: latest.id } : null)
    if (latest?.status === 'published' && can('results.publish')) {
      const { data: codeRows } = await db.from('student_result_codes').select('student_id,result_code').eq('school_id', schoolId).eq('master_list_id', latest.id)
      setPublishedCodes((codeRows ?? []) as PublishedCode[])
    } else setPublishedCodes([])
    if (latest && (can('results.approve') || can('results.review'))) {
      const { data: traitRows } = await db.from('student_result_traits').select('student_id,trait_code,rating,teacher_comment,principal_comment,updated_at').eq('school_id', schoolId).eq('master_list_id', latest.id).order('trait_code')
      setTraits((traitRows ?? []) as TraitRecord[])
    } else setTraits([])
  }
  useEffect(() => { if (workspace === 'school' && focused && termId) void refreshWorkflow() }, [schoolId, sessionId, termId, assignmentId, managerClassArmId, workspace])

  useEffect(() => {
    if (workspace !== 'school' || !termId) return
    let active = true
    void db.from('terms').select('is_completed').eq('school_id', schoolId).eq('id', termId).maybeSingle().then(({ data, error: termError }) => {
      if (active && !termError) setTermCompleted(Boolean(data?.is_completed))
      if (active && termError) setError('Term completion needs the latest school workflow migration.')
    })
    return () => { active = false }
  }, [schoolId, termId, workspace])

  useEffect(() => {
    let active = true
    if (!currentSubmission) { setScores([]); return () => { active = false } }
    void db.from('assessment_component_scores').select('student_id,component_id,score').eq('school_id', schoolId).eq('result_submission_id', currentSubmission.id).then(({ data, error: scoreError }) => {
      if (!active) return
      if (scoreError) setError(scoreError.message); else setScores((data ?? []) as Score[])
    })
    return () => { active = false }
  }, [currentSubmission?.id, schoolId])

  async function run(label: string, action: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('')
    try { await action(); setNotice(label); await refreshWorkflow() } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) } finally { setBusy(false) }
  }
  async function createScheme() {
    if (!focused || !termId) return
    const maxima = [componentMaxima.ca1, componentMaxima.ca2, componentMaxima.exam].map(Number)
    if (maxima.some((value) => !Number.isFinite(value) || value <= 0 || value > 100) || Math.abs(maxima.reduce((sum, value) => sum + value, 0) - 100) > 0.001) {
      setError('Assessment maxima must be positive and add up to 100 marks.')
      return
    }
    await run('Assessment scheme saved. Teachers can now submit this class’s scores.', async () => {
      const { data, error: insertError } = await db.from('assessment_schemes').insert({ school_id: schoolId, academic_session_id: sessionId, term_id: termId, class_arm_id: focused.classArmId, name: `${sessions.find((s) => s.id === sessionId)?.name ?? ''} · ${filteredTerms.find((t) => t.id === termId)?.name ?? ''}` }).select('id').single()
      if (insertError) throw insertError
      const schemeComponents = [{ code: 'CA1', name: 'CA 1', maximum_score: maxima[0], sort_order: 1 }, { code: 'CA2', name: 'CA 2', maximum_score: maxima[1], sort_order: 2 }, { code: 'EXAM', name: 'Examination', maximum_score: maxima[2], sort_order: 3 }]
      const { error: componentError } = await db.from('assessment_components').insert(schemeComponents.map((item) => ({ ...item, school_id: schoolId, scheme_id: data.id })))
      if (componentError) throw componentError
    })
  }
  async function ensureSubmission() {
    if (currentSubmission || !focused || !termId || !currentScheme) return currentSubmission
    const { data, error: insertError } = await db.from('result_submissions').insert({ school_id: schoolId, teacher_assignment_id: focused.id, term_id: termId, assessment_scheme_id: currentScheme.id, status: 'draft' }).select('id,teacher_assignment_id,term_id,assessment_scheme_id,status,review_note').single()
    if (insertError) throw insertError
    const created = data as Submission
    setSubmissions((items) => [created, ...items])
    return created
  }
  async function saveScores(submit: boolean) {
    if (!focused || !currentScheme) return
    await run(submit ? 'Scores submitted for review.' : 'Draft scores saved.', async () => {
      const submission = await ensureSubmission(); if (!submission) throw new Error('Could not create the result submission.')
      for (const student of classStudents) for (const component of components) {
        const raw = document.querySelector<HTMLInputElement>(`[data-score="${student.id}:${component.id}"]`)?.value
        if (raw === undefined || raw === '') continue
        const score = Number(raw)
        const { error: saveError } = await db.rpc('save_assessment_component_score', { p_school_id: schoolId, p_submission_id: submission.id, p_student_id: student.id, p_component_id: component.id, p_score: score })
        if (saveError) throw saveError
      }
      if (submit) {
        const { error: submitError } = await db.rpc('submit_result_submission', { p_school_id: schoolId, p_submission_id: submission.id })
        if (submitError) throw submitError
      }
    })
  }
  async function review(action: 'return' | 'approve') {
    if (!currentSubmission) return
    await run(action === 'return' ? 'Submission returned to the teacher.' : 'Subject result approved.', async () => {
      const { error: reviewError } = await db.rpc('review_result_submission', { p_school_id: schoolId, p_submission_id: currentSubmission.id, p_action: action, p_reason: action === 'return' ? 'Please review and correct the submitted scores.' : 'Approved by school management.' })
      if (reviewError) throw reviewError
    })
  }
  async function compileMasterList() {
    if (!focused) return
    await run('Master List approved and saved as a new version.', async () => {
      const { data, error: compileError } = await db.rpc('approve_result_master_list', { p_school_id: schoolId, p_session_id: sessionId, p_term_id: termId, p_class_arm_id: focused.classArmId })
      if (compileError) throw compileError
      setSchemeId(String(data ?? ''))
    })
  }
  async function toggleTermCompletion() {
    if (!can('academics.manage') || !termId) return
    setBusy(true); setError(''); setNotice('')
    try {
      const next = !termCompleted
      const { data: authData } = await db.auth.getUser()
      const { error: updateError } = await db.from('terms').update({ is_completed: next, completed_at: next ? new Date().toISOString() : null, completed_by: next ? authData.user?.id ?? null : null }).eq('school_id', schoolId).eq('id', termId)
      if (updateError) throw updateError
      setTermCompleted(next); setNotice(next ? 'This academic term is marked complete.' : 'This academic term has been reopened.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Term completion could not be saved.') }
    finally { setBusy(false) }
  }
  async function publishMasterList() {
    if (!master || typeof master.id !== 'string') return
    await run('Master List published. Student verification codes are ready.', async () => {
      const { data, error: publishError } = await db.rpc('publish_result_master_list', { p_school_id: schoolId, p_master_list_id: master.id })
      if (publishError) throw publishError
      setPublishedCodes((Array.isArray(data) ? data : []) as PublishedCode[])
      setNotice(`Published. ${Array.isArray(data) ? data.length : 0} individual student code(s) generated.`)
    })
  }
  async function saveTrait(event: FormEvent) {
    event.preventDefault()
    if (!master || typeof master.id !== 'string') return
    await run('General assessment saved to the approved Master List.', async () => {
      const traitCode = traitForm.traitCode.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
      if (traitCode.length < 2 || traitCode.length > 40) throw new Error('Trait name must be between 2 and 40 letters or numbers.')
      const { error: traitError } = await db.rpc('set_result_trait', { p_school_id: schoolId, p_master_list_id: master.id, p_student_id: traitForm.studentId, p_trait_code: traitCode, p_rating: Number(traitForm.rating), p_teacher_comment: traitForm.teacherComment, p_principal_comment: traitForm.principalComment })
      if (traitError) throw traitError
    })
  }
  async function selectMasterVersion(versionId: string) {
    const version = masterVersions.find((item) => item.id === versionId)
    if (!version || !focused) return
    setBusy(true); setError('')
    try {
      const { data, error: versionError } = await db.from('result_master_lists').select('id,version,status,snapshot').eq('school_id', schoolId).eq('id', version.id).single()
      if (versionError) throw versionError
      setMaster({ ...(data.snapshot as Record<string, unknown>), id: data.id, version: data.version, status: data.status })
      if (version.status === 'published' && can('results.publish')) {
        const { data: codes, error: codeError } = await db.from('student_result_codes').select('student_id,result_code').eq('school_id', schoolId).eq('master_list_id', version.id)
        if (codeError) throw codeError
        setPublishedCodes((codes ?? []) as PublishedCode[])
      } else setPublishedCodes([])
      if (can('results.review') || can('results.approve')) {
        const { data: rows, error: traitError } = await db.from('student_result_traits').select('student_id,trait_code,rating,teacher_comment,principal_comment,updated_at').eq('school_id', schoolId).eq('master_list_id', version.id).order('trait_code')
        if (traitError) throw traitError
        setTraits((rows ?? []) as TraitRecord[])
      } else setTraits([])
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) } finally { setBusy(false) }
  }
  async function fetchStudentResult(event: FormEvent) {
    event.preventDefault(); setError(''); setStudentResult(null); setBusy(true)
    try { const { data, error: resultError } = await db.rpc('get_my_published_result', { p_school_id: schoolId, p_session_id: sessionId, p_term_id: termId, p_result_code: resultCode }); if (resultError) throw resultError; setStudentResult(data as Record<string, unknown>) } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not verify this result code.') } finally { setBusy(false) }
  }

  if (loading) return <div className="page-content module-page"><PageIntro kicker="RESULTS MANAGEMENT" title="Results workspace" subtitle={`${schoolName} · loading school records`} /><section className="panel table-loading" role="status"><span className="spinner" /> Loading sessions, classes and assigned students…</section></div>
  return <div className="page-content module-page" data-module="results"><PageIntro kicker={workspace === 'student' ? 'CONNECTED STUDENT PORTAL' : 'RESULTS MANAGEMENT'} title={workspace === 'student' ? 'My published result' : 'Results workspace'} subtitle={`${schoolName} · session, term, subject submissions and publication history`} />
    {error && <div className="notice notice-error operation-notice" role="alert">{error}</div>}{notice && <div className="notice notice-success operation-notice" role="status">{notice}</div>}
    <section className="panel data-panel"><div className="form-grid"><label className="field"><span>Academic session</span><select value={sessionId} onChange={(e) => setSessionId(e.target.value)}>{sessions.map((item) => <option key={item.id} value={item.id}>{item.name}{item.isCurrent ? ' · Current' : ''}</option>)}</select></label><label className="field"><span>Term</span><select value={termId} onChange={(e) => setTermId(e.target.value)}>{filteredTerms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{workspace === 'school' && managementOnly && <label className="field field-wide"><span>Class and arm</span><select value={managerClassArmId || managerArms[0]?.id || ''} onChange={(e) => setManagerClassArmId(e.target.value)}>{managerArms.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>}{workspace === 'school' && !managementOnly && <label className="field field-wide"><span>Assigned class and subject</span><select value={focused?.id ?? ''} onChange={(e) => setAssignmentId(e.target.value)}>{activeAssignments.map((item) => <option key={item.id} value={item.id}>{item.classLabel} · {item.subjectName} · {item.teacherName}</option>)}</select></label>}</div></section>
    {workspace === 'student' ? <section className="panel data-panel"><h2>Verify and view your report</h2><p>Only a published result belonging to your signed-in student account will be returned.</p><form className="operation-form" onSubmit={fetchStudentResult}><label className="field"><span>Result verification code</span><input value={resultCode} onChange={(e) => setResultCode(e.target.value)} required autoComplete="one-time-code" /></label><button className={greenButton} disabled={busy || !termId}>{busy ? 'Checking…' : 'View my result'}</button></form>{studentResult && <StudentReportCard result={studentResult} schoolName={schoolName} sessionName={sessions.find((item) => item.id === sessionId)?.name ?? ''} termName={filteredTerms.find((item) => item.id === termId)?.name ?? ''} />}</section> : <>
      {!activeAssignments.length && <section className="panel table-empty"><h2>No active teacher assignments</h2><p>Assign teachers to a class, subject and session before result entry.</p></section>}
      {focused && <>{managementOnly && <section className="panel data-panel"><div className="panel-header"><div><h2>{focused.classLabel} · class result status</h2><p>Management sees class completion and the Master List publication workflow.</p></div><span className={`status-tag ${termCompleted ? 'status-approved' : 'status-pending'}`}><i />{termCompleted ? 'Term complete' : 'Term in progress'}</span></div><div className="student-summary-row"><div className="student-summary"><span className="summary-symbol blue"><span>01</span></span><div><small>Subject assignments</small><strong>{activeAssignments.filter((item) => item.classArmId === focused.classArmId).length}</strong></div></div><div className="student-summary"><span className="summary-symbol amber"><span>02</span></span><div><small>Approved</small><strong>{submissions.filter((item) => activeAssignments.some((assignment) => assignment.classArmId === focused.classArmId && assignment.id === item.teacher_assignment_id) && ['approved','published'].includes(item.status)).length}</strong></div></div><div className="student-summary"><span className="summary-symbol green"><span>03</span></span><div><small>Master List</small><strong>{master ? String(master.status) : 'Not compiled'}</strong></div></div></div>{can('academics.manage') && <button className="button button-secondary button-small" disabled={busy} onClick={() => void toggleTermCompletion()}>{termCompleted ? 'Reopen term' : 'Mark term complete'}</button>}</section>}{!managementOnly && <section className="panel data-panel"><div className="panel-header"><div><h2>{focused.subjectName} · {focused.classLabel}</h2><p>Teacher: {focused.teacherName} · {currentSubmission?.status ?? 'Not started'}{currentSubmission?.review_note ? ` · ${currentSubmission.review_note}` : ''}</p></div>{currentSubmission && <span className="status-tag"><i />{currentSubmission.status}</span>}</div>
        {!currentScheme && can('academics.manage') && <div className="empty-action"><p>No assessment scheme exists for this class and term. Configure each maximum; the total must be 100.</p><div className="form-grid assessment-maxima"><label className="field"><span>CA 1 maximum</span><input type="number" min="1" max="100" value={componentMaxima.ca1} onChange={(event) => setComponentMaxima((current) => ({ ...current, ca1: event.target.value }))} /></label><label className="field"><span>CA 2 maximum</span><input type="number" min="1" max="100" value={componentMaxima.ca2} onChange={(event) => setComponentMaxima((current) => ({ ...current, ca2: event.target.value }))} /></label><label className="field"><span>Examination maximum</span><input type="number" min="1" max="100" value={componentMaxima.exam} onChange={(event) => setComponentMaxima((current) => ({ ...current, exam: event.target.value }))} /></label></div><button className={greenButton} onClick={() => void createScheme()}>Save assessment scheme</button></div>}
        {currentScheme && <>{components.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Student</th>{components.map((item) => <th key={item.id}>{item.name}<small className="table-subline">Max {item.maximum_score}</small></th>)}</tr></thead><tbody>{classStudents.map((student) => <tr key={student.id}><td><strong>{student.fullName}</strong><small className="table-subline">{student.registrationNumber}</small></td>{components.map((component) => { const previous = scores.find((item) => item.student_id === student.id && item.component_id === component.id); const editable = can('results.enter_assigned') && ['draft','returned',undefined].includes(currentSubmission?.status); return <td key={component.id}>{editable ? <input className="score-input" data-score={`${student.id}:${component.id}`} type="number" min="0" max={component.maximum_score} step="0.01" defaultValue={previous?.score ?? ''} aria-label={`${component.name} for ${student.fullName}`} /> : previous?.score ?? '—'}</td> })}</tr>)}</tbody></table></div> : <div className="table-empty"><h3>Assessment components are not configured</h3><p>A school manager must create the class assessment scheme first.</p></div>}
          {can('results.enter_assigned') && components.length > 0 && ['draft','returned',undefined].includes(currentSubmission?.status) && <div className="catalog-form-actions"><button className="button button-secondary" disabled={busy} onClick={() => void saveScores(false)}>Save draft</button><button className={greenButton} disabled={busy || !classStudents.length} onClick={() => void saveScores(true)}>Submit for review</button></div>}
          {currentSubmission?.status === 'submitted' && can('results.review') && <button className="button button-secondary button-small" disabled={busy} onClick={() => void review('return')}>Return for correction</button>}{currentSubmission?.status === 'submitted' && can('results.approve') && <button className={greenButton} disabled={busy} onClick={() => void review('approve')}>Approve subject results</button>}
        </>}
      </section>}{!managementOnly && null}<section className="panel data-panel"><div className="panel-header"><div><h2>Class Master List</h2><p>Compilation is blocked until every active teacher assignment for this class, session and term is approved and complete.</p></div><span>{master ? `Version ${String(master.version)} · ${String(master.status)}` : 'No approved version'}</span></div>{masterVersions.length > 0 && <label className="field master-version-select"><span>Publication history</span><select value={String(master?.id ?? '')} onChange={(event) => void selectMasterVersion(event.target.value)}>{masterVersions.map((item) => <option value={item.id} key={item.id}>Version {item.version} · {item.status} · {new Date(item.approved_at).toLocaleDateString('en-NG')}</option>)}</select></label>}{can('results.approve') && <button className={greenButton} disabled={busy} onClick={() => void compileMasterList()}>Compile class Master List</button>}{master && <><MasterListTable students={(master.students as SnapshotStudent[] | undefined) ?? []} />{can('results.approve') && master.status === 'approved' && <form className="operation-form trait-form" onSubmit={saveTrait}><h3>General assessment</h3><p>Enter the school’s approved trait names here; no trait labels are assumed by KS Core.</p><div className="form-grid"><label className="field"><span>Student</span><select required value={traitForm.studentId} onChange={(event) => setTraitForm((current) => ({ ...current, studentId: event.target.value }))}><option value="">Choose student</option>{((master.students as SnapshotStudent[] | undefined) ?? []).map((student) => <option key={student.student_id} value={student.student_id}>{student.full_name} · {student.registration_number}</option>)}</select></label><label className="field"><span>Trait name</span><input required maxLength={40} value={traitForm.traitCode} onChange={(event) => setTraitForm((current) => ({ ...current, traitCode: event.target.value }))} placeholder="Enter school-approved trait" /></label><label className="field"><span>Rating (1–5)</span><select value={traitForm.rating} onChange={(event) => setTraitForm((current) => ({ ...current, rating: event.target.value }))}>{[5,4,3,2,1].map((rating) => <option value={rating} key={rating}>{rating}</option>)}</select></label><label className="field"><span>Teacher comment</span><input value={traitForm.teacherComment} onChange={(event) => setTraitForm((current) => ({ ...current, teacherComment: event.target.value }))} /></label><label className="field"><span>Principal comment</span><input value={traitForm.principalComment} onChange={(event) => setTraitForm((current) => ({ ...current, principalComment: event.target.value }))} /></label></div><button className="button button-secondary button-small" disabled={busy}>Save trait rating</button></form>}{traits.length > 0 && <div className="table-scroll"><h3>Saved trait assessments</h3><table className="data-table"><thead><tr><th>Student</th><th>Trait</th><th>Rating</th><th>Teacher comment</th><th>Principal comment</th></tr></thead><tbody>{traits.map((item) => { const student = ((master.students as SnapshotStudent[] | undefined) ?? []).find((row) => row.student_id === item.student_id); return <tr key={`${item.student_id}-${item.trait_code}`}><td>{student?.full_name}</td><td>{item.trait_code.replaceAll('_', ' ')}</td><td>{item.rating}</td><td>{item.teacher_comment || '—'}</td><td>{item.principal_comment || '—'}</td></tr> })}</tbody></table></div>}{can('results.publish') && master.status === 'approved' && <button className={greenButton} disabled={busy} onClick={() => void publishMasterList()}>Publish to student portal</button>}{master.status === 'published' && can('results.publish') && publishedCodes.length > 0 && <div className="table-scroll"><h3>Private student verification codes</h3><table className="data-table"><thead><tr><th>Student</th><th>Registration</th><th>Result code</th></tr></thead><tbody>{publishedCodes.map((item) => { const row = ((master.students as SnapshotStudent[] | undefined) ?? []).find((student) => student.student_id === item.student_id); return <tr key={item.student_id}><td>{row?.full_name}</td><td>{row?.registration_number}</td><td><code>{item.result_code}</code></td></tr> })}</tbody></table></div>}</>}</section></>}
    </>}
  </div>
}

function MasterListTable({ students }: { students: SnapshotStudent[] }) {
  const subjectNames = [...new Set(students.flatMap((student) => student.subjects.map((subject) => subject.subject_name)))].sort((a, b) => a.localeCompare(b))
  const computed = students.map((student) => {
    const bySubject = new Map(student.subjects.map((subject) => [subject.subject_name, subject.components.reduce((sum, component) => sum + Number(component.score), 0)]))
    const totals = student.subjects.flatMap((subject) => subject.components).reduce((sum, component) => sum + Number(component.score), 0)
    const maximum = student.subjects.flatMap((subject) => subject.components).reduce((sum, component) => sum + Number(component.maximum_score), 0)
    const percentages = student.subjects.map((subject) => { const subjectTotal = subject.components.reduce((sum, component) => sum + Number(component.score), 0); const subjectMax = subject.components.reduce((sum, component) => sum + Number(component.maximum_score), 0); return subjectMax > 0 ? subjectTotal / subjectMax * 100 : 0 })
    const average = percentages.length ? percentages.reduce((sum, percentage) => sum + percentage, 0) / percentages.length : 0
    return { student, bySubject, totals, maximum, average }
  }).sort((a, b) => b.average - a.average || a.student.full_name.localeCompare(b.student.full_name))
  let place = 0
  let lastAverage: number | null = null
  const ranked = computed.map((row, index) => { if (row.average !== lastAverage) place = index + 1; lastAverage = row.average; return { ...row, place } })
  if (!students.length) return <div className="table-empty"><h3>No students in this Master List</h3><p>After all active subject submissions are approved, compile this class again.</p></div>
  return <section className="master-list-print"><div className="master-list-print-heading"><h3>Student ranking</h3><button className="button button-secondary button-small" onClick={() => window.print()}>Print / Save PDF</button></div><div className="table-scroll"><table className="data-table master-list-table"><thead><tr><th>Position</th><th>Student</th><th>Registration</th>{subjectNames.map((name) => <th key={name}>{name}</th>)}<th>Total</th><th>Average</th></tr></thead><tbody>{ranked.map((row) => <tr key={row.student.student_id}><td><strong>{row.place}</strong></td><td><strong>{row.student.full_name}</strong></td><td>{row.student.registration_number}</td>{subjectNames.map((name) => <td key={name}>{row.bySubject.get(name) ?? '—'}</td>)}<td>{row.totals} / {row.maximum}</td><td>{row.average.toFixed(1)}%</td></tr>)}</tbody></table></div></section>
}

function StudentReportCard({ result, schoolName, sessionName, termName }: { result: Record<string, unknown>; schoolName: string; sessionName: string; termName: string }) {
  const student = (result.student_result ?? {}) as SnapshotStudent
  const subjects = student.subjects ?? []
  const total = subjects.flatMap((subject) => subject.components).reduce((sum, component) => sum + Number(component.score), 0)
  const maximum = subjects.flatMap((subject) => subject.components).reduce((sum, component) => sum + Number(component.maximum_score), 0)
  const traits = (result.traits ?? []) as Array<{ trait_code: string; rating: number; teacher_comment: string; principal_comment: string }>
  const subjectAverages = subjects.map((subject) => { const total = subject.components.reduce((sum, component) => sum + Number(component.score), 0); const maximum = subject.components.reduce((sum, component) => sum + Number(component.maximum_score), 0); return maximum ? total / maximum * 100 : 0 })
  const average = subjectAverages.length ? subjectAverages.reduce((sum, item) => sum + item, 0) / subjectAverages.length : 0
  return <article className="report-card-print"><header><p className="section-kicker">OFFICIAL STUDENT REPORT</p><h1>{schoolName}</h1><p>{sessionName} · {termName}</p></header><section className="report-student-details"><div><span>Student</span><strong>{student.full_name}</strong></div><div><span>Registration number</span><strong>{student.registration_number}</strong></div><div><span>Subjects</span><strong>{subjects.length}</strong></div><div><span>Overall average</span><strong>{average.toFixed(1)}%</strong></div><div><span>Aggregate</span><strong>{total} / {maximum}</strong></div></section><div className="table-scroll"><table className="data-table"><thead><tr><th>Subject</th><th>CA 1</th><th>CA 2</th><th>Examination</th><th>Total</th><th>Maximum</th><th>Percent</th></tr></thead><tbody>{subjects.map((subject) => { const components = subject.components; const scoreFor = (code: string) => components.find((component) => component.code === code)?.score ?? '—'; const sum = components.reduce((value, component) => value + Number(component.score), 0); const max = components.reduce((value, component) => value + Number(component.maximum_score), 0); return <tr key={subject.subject_id}><td><strong>{subject.subject_name}</strong></td><td>{scoreFor('CA1')}</td><td>{scoreFor('CA2')}</td><td>{scoreFor('EXAM')}</td><td>{sum}</td><td>{max}</td><td>{max ? `${(sum / max * 100).toFixed(1)}%` : '—'}</td></tr> })}</tbody></table></div>{traits.length > 0 && <section><h2>General assessment</h2><div className="table-scroll"><table className="data-table"><thead><tr><th>Trait</th><th>Rating (1–5)</th><th>Teacher comment</th><th>Principal comment</th></tr></thead><tbody>{traits.map((trait) => <tr key={trait.trait_code}><td>{trait.trait_code.replaceAll('_', ' ')}</td><td>{trait.rating}</td><td>{trait.teacher_comment || '—'}</td><td>{trait.principal_comment || '—'}</td></tr>)}</tbody></table></div></section>}<footer className="report-comments"><div><strong>Teacher’s comment</strong><p>{traits.find((trait) => trait.teacher_comment)?.teacher_comment || '—'}</p></div><div><strong>Principal’s comment</strong><p>{traits.find((trait) => trait.principal_comment)?.principal_comment || '—'}</p></div></footer></article>
}
