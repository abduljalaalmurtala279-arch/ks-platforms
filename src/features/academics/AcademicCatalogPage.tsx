import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../../components/PageIntro'
import { createClassArm, createSubject, listClasses, listSubjects, type SubjectOption } from '../../lib/schoolCatalog'
import { allocationLanes, type AllocationPathway, type SubjectAllocation } from '../../lib/allocation'
import { listSubjectAllocations, removeSubjectAllocation, saveSubjectAllocation } from '../../lib/subjectAllocationRepository'
import { demoMode, requireSupabase } from '../../lib/supabase'
import { listStudents, type StudentRecord } from '../../lib/studentRepository'

type Props = { schoolId: string; canManage: boolean; initialTab?: Tab }
type Tab = 'classes' | 'subjects'
type SchoolClass = { id: string; name: string; sortOrder: number; arms: Array<{ id: string; className: string; armName: string }> }
type LevelBand = 'foundation' | 'junior' | 'senior'
type StudentAccessCard = { studentId: string; fullName: string; registrationNumber: string; accessCode: string }
const schoolClassNames = ['Playgroup', 'Creche', ...Array.from({ length: 5 }, (_, index) => `Nursery ${index + 1}`), ...Array.from({ length: 6 }, (_, index) => `Primary ${index + 1}`), 'JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3']
function levelBand(name: string): LevelBand { return name.startsWith('SS') ? 'senior' : name.startsWith('JSS') ? 'junior' : 'foundation' }

const allocationLabel = (pathway: AllocationPathway) => pathway === null ? 'All students' : `${pathway[0].toUpperCase()}${pathway.slice(1)} pathway`
const allocationKey = (subjectId: string, pathway: AllocationPathway) => `${subjectId}:${pathway ?? 'all'}`

export function AcademicCatalogPage({ schoolId, canManage, initialTab = 'classes' }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab)
  const [classes, setClasses] = useState<SchoolClass[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [allocations, setAllocations] = useState<SubjectAllocation[]>([])
  const [allocationClassId, setAllocationClassId] = useState('')
  const [level, setLevel] = useState<LevelBand>(initialTab === 'subjects' ? 'junior' : 'foundation')
  const [studentCounts, setStudentCounts] = useState<Record<string, number>>({})
  const [studentArmCounts, setStudentArmCounts] = useState<Record<string, number>>({})
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [activeArm, setActiveArm] = useState<{ id: string; className: string; armName: string } | null>(null)
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([])
  const [accessCards, setAccessCards] = useState<StudentAccessCard[]>([])
  const [accessBusy, setAccessBusy] = useState(false)
  const [accessError, setAccessError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [allocationError, setAllocationError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savingAllocation, setSavingAllocation] = useState('')
  const [className, setClassName] = useState('JSS1')
  const [armName, setArmName] = useState('')
  const [subjectName, setSubjectName] = useState('')
  const [subjectCode, setSubjectCode] = useState('')
  const [subjectRangeStart, setSubjectRangeStart] = useState('')
  const [subjectRangeEnd, setSubjectRangeEnd] = useState('')
  const [subjectPathway, setSubjectPathway] = useState<AllocationPathway>(null)

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const [classRows, subjectRows, allocationRows, studentRows] = await Promise.all([
        listClasses(schoolId), listSubjects(schoolId), listSubjectAllocations(schoolId), listStudents(schoolId),
      ])
      const orderedClasses = [...classRows].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      setClasses(orderedClasses)
      setSubjects(subjectRows)
      setAllocations(allocationRows)
      setStudents(studentRows)
      setStudentCounts(studentRows.reduce<Record<string, number>>((counts, student) => { const className = student.classLabel.split(' · ')[0].trim().toUpperCase(); counts[className] = (counts[className] ?? 0) + 1; return counts }, {}))
      setStudentArmCounts(studentRows.reduce<Record<string, number>>((counts, student) => { const [className, armName] = student.classLabel.split(' · ').map((part) => part.trim().toUpperCase()); if (className && armName) { const key = `${className}|${armName}`; counts[key] = (counts[key] ?? 0) + 1 } return counts }, {}))
      setAllocationClassId((current) => orderedClasses.some((item) => item.id === current && levelBand(item.name) === level) ? current : orderedClasses.find((item) => levelBand(item.name) === level)?.id ?? '')
    } catch {
      setError('The academic catalogue could not be loaded. Check the connection and your school permissions.')
    } finally { setLoading(false) }
  }

  useEffect(() => { void refresh() }, [schoolId, level])

  const levelClasses = classes.filter((item) => levelBand(item.name) === level)
  const selectedClass = levelClasses.find((item) => item.id === allocationClassId) ?? null
  const classAllocations = useMemo(() => allocations.filter((item) => item.classId === allocationClassId), [allocations, allocationClassId])
  const activeArmStudents = useMemo(() => activeArm ? students.filter((student) => student.classArmId === activeArm.id) : [], [activeArm, students])

  async function generateStudentCodes(studentIds?: string[]) {
    if (!activeArm) return
    setAccessBusy(true)
    setAccessError('')
    setAccessCards([])
    try {
      if (demoMode) {
        const target = studentIds?.length ? activeArmStudents.filter((student) => studentIds.includes(student.id)) : activeArmStudents.filter((student) => student.status === 'active')
        setAccessCards(target.map((student) => ({ studentId: student.id, fullName: student.fullName, registrationNumber: student.registrationNumber, accessCode: String([...student.id].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 7) % 100_000_000).padStart(8, '0') })))
        return
      }
      const { data, error: invokeError } = await requireSupabase().functions.invoke('student-access', { body: { action: 'codes', school_id: schoolId, class_arm_id: activeArm.id, ...(studentIds?.length ? { student_ids: studentIds } : {}) } })
      if (invokeError) {
        const functionError = invokeError as Error & { context?: unknown }
        const context = functionError.context
        if (context instanceof Response) {
          let serverMessage = ''
          try { serverMessage = String((await context.clone().json() as { error?: string }).error ?? '') } catch { /* response may not contain JSON */ }
          if (serverMessage) throw new Error(serverMessage)
          if (context.status === 404) throw new Error('Student access service is not deployed to this Supabase project yet.')
          if (context.status === 503) throw new Error('Student access service is missing its secure code-generation configuration.')
          throw new Error(`Student access service returned HTTP ${context.status}.`)
        }
        throw new Error('Could not reach the student access service. Check the connection and confirm that the student-access Edge Function is deployed.')
      }
      const response = data as { records?: StudentAccessCard[]; error?: string }
      if (!Array.isArray(response?.records) || !response.records.length) throw new Error(response?.error ?? 'No active students were found for this class.')
      setAccessCards(response.records)
    } catch (caught) {
      setAccessError(caught instanceof Error ? caught.message : 'Student access codes could not be generated.')
    } finally { setAccessBusy(false) }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage) return
    setSaving(true)
    setError('')
    try {
      if (tab === 'classes') {
        await createClassArm(schoolId, className, armName)
        setArmName('')
        setSuccess(`${className} ${armName.trim().toUpperCase()} added.`)
      } else {
        const startIndex = levelClasses.findIndex((item) => item.id === subjectRangeStart)
        const endIndex = levelClasses.findIndex((item) => item.id === subjectRangeEnd)
        if (startIndex < 0 || endIndex < startIndex) throw new Error('Choose a valid start and end class range.')
        if (level === 'senior' && !subjectPathway) throw new Error('Choose Science, Arts, or Commerce for this senior subject.')
        const created = await createSubject(schoolId, { name: subjectName, code: subjectCode })
        for (const targetClass of levelClasses.slice(startIndex, endIndex + 1)) {
          await saveSubjectAllocation(schoolId, targetClass.name, targetClass.id, created.id, level === 'senior' ? subjectPathway : null, true)
        }
        setSubjectName('')
        setSubjectCode('')
        setSubjectRangeStart('')
        setSubjectRangeEnd('')
        setSubjectPathway(null)
        setSuccess(`${subjectName.trim()} added and allocated from ${levelClasses[startIndex].name} through ${levelClasses[endIndex].name}${level === 'senior' ? ` · ${subjectPathway}` : ''}.`)
      }
      setShowForm(false)
      await refresh()
      window.setTimeout(() => setSuccess(''), 3500)
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'The catalogue item could not be saved.'
      setError(message.includes('duplicate') || message.includes('already exists') ? 'That class arm, subject name or code already exists for this school.' : message)
    } finally { setSaving(false) }
  }

  async function toggleAllocation(subject: SubjectOption, pathway: AllocationPathway, required?: boolean) {
    if (!canManage || !selectedClass) return
    const key = allocationKey(subject.id, pathway)
    setSavingAllocation(key)
    setAllocationError('')
    try {
      const existing = classAllocations.find((item) => item.subjectId === subject.id && item.pathway === pathway)
      if (existing && required === undefined) {
        await removeSubjectAllocation(schoolId, selectedClass.id, subject.id, pathway)
      } else {
        await saveSubjectAllocation(schoolId, selectedClass.name, selectedClass.id, subject.id, pathway, required ?? true)
      }
      await refresh()
    } catch (caught) {
      setAllocationError(caught instanceof Error ? caught.message : 'The subject allocation could not be saved.')
    } finally { setSavingAllocation('') }
  }

  return <div className="page-content">
    <PageIntro kicker="ACADEMIC SETUP" title={tab === 'classes' ? 'Classes & arms' : 'Subjects'} subtitle="Configure the class structure and subject catalogue for this school." action={canManage ? <button className="button button-primary" onClick={() => { setError(''); setShowForm(true) }}><Icon name="plus" size={16} />{tab === 'classes' ? 'Add class arm' : 'Add subject'}</button> : undefined} />
    <div className="catalog-tabs" role="tablist" aria-label="Academic catalogue"><button role="tab" aria-selected={tab === 'classes'} className={tab === 'classes' ? 'catalog-tab active' : 'catalog-tab'} onClick={() => { setTab('classes'); setShowForm(false); setError('') }}>Classes & arms</button><button role="tab" aria-selected={tab === 'subjects'} className={tab === 'subjects' ? 'catalog-tab active' : 'catalog-tab'} onClick={() => { setTab('subjects'); setShowForm(false); setError('') }}>Subjects & allocation</button></div>
    {error && <div className="notice notice-error" role="alert">{error} <button className="text-button" onClick={() => void refresh()}>Retry</button></div>}
    {success && <div className="notice notice-success" role="status">{success}</div>}
    {showForm && canManage && <section className="panel catalog-form-panel"><form className="catalog-form" onSubmit={submit}><div className="catalog-form-heading"><div><h2>{tab === 'classes' ? 'Add a class arm' : 'Add a subject'}</h2><p>Changes apply to {tab === 'classes' ? 'this school’s class structure' : 'the selected class range'}.</p></div><button type="button" className="icon-button" aria-label="Close form" onClick={() => setShowForm(false)}><Icon name="close" size={17} /></button></div>{tab === 'classes' ? <div className="form-grid"><label className="field"><span>Class <b>*</b></span><select value={className} onChange={(event) => setClassName(event.target.value)}>{schoolClassNames.map((name) => <option key={name}>{name}</option>)}</select></label><label className="field"><span>Arm name <b>*</b></span><input required maxLength={24} value={armName} onChange={(event) => setArmName(event.target.value)} placeholder="e.g. A" /></label></div> : <div className="form-grid"><label className="field"><span>Subject name <b>*</b></span><input autoFocus required maxLength={120} value={subjectName} onChange={(event) => setSubjectName(event.target.value)} placeholder="Enter subject name" /></label><label className="field"><span>Subject code</span><input maxLength={24} value={subjectCode} onChange={(event) => setSubjectCode(event.target.value)} placeholder="Optional" /></label><label className="field"><span>From class <b>*</b></span><select required value={subjectRangeStart} onChange={(event) => { setSubjectRangeStart(event.target.value); if (!subjectRangeEnd || levelClasses.findIndex((item) => item.id === subjectRangeEnd) < levelClasses.findIndex((item) => item.id === event.target.value)) setSubjectRangeEnd(event.target.value) }}><option value="">Choose start class</option>{levelClasses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="field"><span>Through class <b>*</b></span><select required value={subjectRangeEnd} onChange={(event) => setSubjectRangeEnd(event.target.value)}><option value="">Choose end class</option>{levelClasses.filter((item) => !subjectRangeStart || levelClasses.findIndex((candidate) => candidate.id === item.id) >= levelClasses.findIndex((candidate) => candidate.id === subjectRangeStart)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{level === 'senior' && <label className="field"><span>Senior pathway <b>*</b></span><select required value={subjectPathway ?? ''} onChange={(event) => setSubjectPathway(event.target.value as AllocationPathway)}><option value="">Choose a pathway</option><option value="science">Science</option><option value="arts">Arts</option><option value="commerce">Commerce</option></select></label>}<p className="allocation-guidance field-wide">This creates the subject and assigns it only to the selected class range{level === 'senior' ? ' and pathway' : ''}. You can adjust individual class allocations afterward.</p></div>}<div className="catalog-form-actions"><button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div></form></section>}

    {tab === 'subjects' && <section className="panel allocation-panel" aria-labelledby="allocation-title">
      <div className="subject-stage-tabs" role="tablist" aria-label="School level subject groups">{([{ id: 'foundation', label: 'Early years & primary' }, { id: 'junior', label: 'Junior secondary · JSS1–JSS3' }, { id: 'senior', label: 'Senior secondary · SS1–SS3' }] as const).map((item) => <button type="button" role="tab" aria-selected={level === item.id} className={level === item.id ? 'selected' : ''} key={item.id} onClick={() => { setLevel(item.id); setAllocationError('') }}>{item.label}</button>)}</div>      <div className="panel-header allocation-heading"><div><h2 id="allocation-title">Class subject allocation</h2><p>Choose subjects for the selected school level and class.</p></div><label className="field allocation-class-select"><span>Class</span><select aria-label="Choose class for subject allocation" value={allocationClassId} onChange={(event) => { setAllocationClassId(event.target.value); setAllocationError('') }}><option value="">Select a class</option>{levelClasses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
      {demoMode && <div className="notice notice-soft allocation-demo-note" role="status"><Icon name="info" size={15} />This local demo stores allocation changes in this browser only; they are not school database records.</div>}
      {allocationError && <div className="notice notice-error" role="alert">{allocationError}</div>}
      {loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading subject allocations.</div> : !selectedClass ? <div className="table-empty"><h3>No class selected</h3><p>Add a class and arm before configuring its subjects.</p></div> : subjects.length === 0 ? <div className="table-empty"><h3>No subjects configured</h3><p>Add subjects to the catalogue before allocating them to {selectedClass.name}.</p></div> : <>
        <p className="allocation-guidance">A subject assigned to <strong>All students</strong> is shared across the class. Science and Arts assignments apply only to students on that pathway. A student’s pathway is independent of gender.</p>
        <div className="table-scroll allocation-table-wrap"><table className="data-table allocation-table"><thead><tr><th>Subject</th>{allocationLanes(selectedClass.name).map((pathway) => <th key={pathway ?? 'all'}>{allocationLabel(pathway)}</th>)}</tr></thead><tbody>{subjects.map((subject) => <tr key={subject.id}><td><strong>{subject.name}</strong>{subject.code && <small className="allocation-code">{subject.code}</small>}</td>{allocationLanes(selectedClass.name).map((pathway) => {
          const existing = classAllocations.find((item) => item.subjectId === subject.id && item.pathway === pathway)
          const key = allocationKey(subject.id, pathway)
          const busy = savingAllocation === key
          return <td key={pathway ?? 'all'}><div className="allocation-cell"><button type="button" className={`allocation-toggle ${existing ? 'is-assigned' : ''}`} aria-pressed={Boolean(existing)} aria-label={`${existing ? 'Remove' : 'Assign'} ${subject.name} ${allocationLabel(pathway)} for ${selectedClass.name}`} disabled={!canManage || savingAllocation !== ''} onClick={() => void toggleAllocation(subject, pathway)}>{busy ? <span className="spinner" /> : <><Icon name={existing ? 'check' : 'plus'} size={14} />{existing ? 'Assigned' : 'Assign'}</>}</button>{existing && <label className="allocation-required"><input type="checkbox" checked={existing.isRequired} disabled={!canManage || savingAllocation !== ''} onChange={() => void toggleAllocation(subject, pathway, !existing.isRequired)} /><span>Required</span></label>}</div></td>
        })}</tr>)}</tbody></table></div>
      </>}
      <div className="allocation-footer"><span>{selectedClass ? `${classAllocations.length} allocation${classAllocations.length === 1 ? '' : 's'} configured for ${selectedClass.name}` : 'Allocation settings are school-scoped.'}</span><span>Changes here never use gender to select a pathway.</span></div>
    </section>}

    <section className="panel data-panel"><div className="panel-header"><div><h2>{tab === 'classes' ? 'School classes' : 'Subject catalogue'}</h2><p>{tab === 'classes' ? 'Select any class arm to view its students and print their access cards.' : 'Subjects are allocated to the exact classes and senior pathways selected by the school.'}</p></div><button className="icon-button" aria-label="Refresh catalogue" onClick={() => void refresh()}><Icon name="history" size={16} /></button></div>{loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading academic catalogue.</div> : tab === 'classes' ? classes.length === 0 ? <div className="table-empty"><h3>No classes configured</h3><p>Add the school’s JSS and SS class arms to begin academic setup.</p>{canManage && <button className="button button-secondary" onClick={() => setShowForm(true)}>Add first class arm</button>}</div> : <div className="catalog-class-grid">{classes.map((item) => <article className="catalog-class-card" key={item.id}><div className="catalog-class-icon"><Icon name="school" size={19} /></div><div className="catalog-class-title"><strong>{item.name}</strong><small>{levelBand(item.name) === 'foundation' ? 'Early years & primary' : levelBand(item.name) === 'junior' ? 'Junior secondary' : 'Senior secondary'}</small></div><span className="catalog-arm-count">{studentCounts[item.name.toUpperCase()] ?? 0} students</span><div className="catalog-arm-list">{item.arms.length ? item.arms.map((arm) => <button type="button" className={`catalog-arm-chip catalog-arm-button ${activeArm?.id === arm.id ? 'selected' : ''}`} key={arm.id} onClick={() => { setActiveArm(arm); setSelectedStudentIds([]); setAccessCards([]); setAccessError('') }}>{arm.armName} · {studentArmCounts[item.name.toUpperCase() + '|' + arm.armName.toUpperCase()] ?? 0} · View students</button>) : <span className="catalog-no-arms">No arms yet</span>}</div></article>)}</div> : subjects.length === 0 ? <div className="table-empty"><h3>No subjects configured</h3><p>Add a subject and choose its class range.</p>{canManage && <button className="button button-secondary" onClick={() => setShowForm(true)}>Add first subject</button>}</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Subject</th><th>Code</th><th>Allocation</th><th>Status</th></tr></thead><tbody>{subjects.map((subject) => <tr key={subject.id}><td><strong>{subject.name}</strong></td><td>{subject.code || '—'}</td><td>By class and pathway</td><td><span className={`status-tag ${subject.isActive ? 'status-active' : 'status-inactive'}`}><i />{subject.isActive ? 'Active' : 'Inactive'}</span></td></tr>)}</tbody></table></div>}</section>

    {tab === 'classes' && activeArm && <section className="panel class-student-panel"><div className="panel-header"><div><p className="section-kicker">{activeArm.className} · {activeArm.armName}</p><h2>Students in this class</h2><p>{activeArmStudents.length} student{activeArmStudents.length === 1 ? '' : 's'} · select students to print specific access cards</p></div><button className="icon-button" aria-label="Close class students" onClick={() => { setActiveArm(null); setSelectedStudentIds([]); setAccessCards([]) }}><Icon name="close" size={17} /></button></div>{activeArmStudents.length ? <><div className="class-student-actions">{canManage && <label className="selection-toggle"><input type="checkbox" checked={selectedStudentIds.length === activeArmStudents.length && activeArmStudents.length > 0} onChange={(event) => setSelectedStudentIds(event.target.checked ? activeArmStudents.map((student) => student.id) : [])} /> Select all students</label>}<span>{selectedStudentIds.length ? `${selectedStudentIds.length} selected` : 'All students'}</span>{canManage && <><button className="button button-secondary" disabled={accessBusy} onClick={() => void generateStudentCodes()}>{accessBusy ? 'Preparing…' : demoMode ? 'Generate demo cards for class' : 'Generate cards for whole class'}</button><button className="button button-primary" disabled={accessBusy || !selectedStudentIds.length} onClick={() => void generateStudentCodes(selectedStudentIds)}>{accessBusy ? 'Preparing…' : `Generate for selected${selectedStudentIds.length ? ` (${selectedStudentIds.length})` : ''}`}</button></>}</div>{demoMode && <div className="notice notice-soft" role="status">Demo only: these sample codes do not sign in to a real student account.</div>}<div className="table-scroll"><table className="data-table"><thead><tr>{canManage && <th>Select</th>}<th>Student</th><th>Registration number</th><th>Status</th></tr></thead><tbody>{activeArmStudents.map((student) => <tr key={student.id}>{canManage && <td><input type="checkbox" aria-label={`Select ${student.fullName}`} checked={selectedStudentIds.includes(student.id)} onChange={(event) => setSelectedStudentIds((current) => event.target.checked ? [...current, student.id] : current.filter((id) => id !== student.id))} /></td>}<td><strong>{student.fullName}</strong></td><td>{student.registrationNumber}</td><td><span className={`status-tag status-${student.status}`}><i />{student.status}</span></td></tr>)}</tbody></table></div></> : <div className="table-empty"><h3>No students are placed in this arm</h3><p>Place students here from Student Management before generating access cards.</p></div>}{accessError && <div className="notice notice-error" role="alert">{accessError}</div>}{accessCards.length > 0 && <div className="student-access-print"><header><h1>{activeArm.className} {activeArm.armName} · Student sign-in cards</h1><p>Keep each card private. The school office can reprint the same code if a card is lost.</p><button className="button button-secondary button-small" onClick={() => window.print()}>Print A4 cards</button></header><div className="student-access-grid">{accessCards.map((card) => <article className="student-access-card" key={card.studentId}><strong>{card.fullName}</strong><span>Registration no. {card.registrationNumber}</span><b>{card.accessCode}</b><small>Student access code · KS Core</small></article>)}</div></div>}</section>}
  </div>
}

