import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../../components/PageIntro'
import { createClassArm, createSubject, listClasses, listSubjects, type SubjectOption } from '../../lib/schoolCatalog'
import { allocationLanes, type AllocationPathway, type SubjectAllocation } from '../../lib/allocation'
import { listSubjectAllocations, removeSubjectAllocation, saveSubjectAllocation } from '../../lib/subjectAllocationRepository'
import { demoMode } from '../../lib/supabase'
import { listStudents } from '../../lib/studentRepository'

type Props = { schoolId: string; canManage: boolean; initialTab?: Tab }
type Tab = 'classes' | 'subjects'
type SchoolClass = { id: string; name: string; sortOrder: number; arms: Array<{ id: string; className: string; armName: string }> }
type LevelBand = 'foundation' | 'junior' | 'senior'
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
  const [subjectCategory, setSubjectCategory] = useState<SubjectOption['category']>('general')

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
        await createSubject(schoolId, { name: subjectName, code: subjectCode, category: subjectCategory })
        setSubjectName('')
        setSubjectCode('')
        setSuccess(`${subjectName.trim()} added to the subject catalogue.`)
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
    {showForm && canManage && <section className="panel catalog-form-panel"><form className="catalog-form" onSubmit={submit}><div className="catalog-form-heading"><div><h2>{tab === 'classes' ? 'Add a class arm' : 'Add a subject'}</h2><p>Changes apply to {tab === 'classes' ? 'this school’s class structure' : 'this school’s subject catalogue'}.</p></div><button type="button" className="icon-button" aria-label="Close form" onClick={() => setShowForm(false)}><Icon name="close" size={17} /></button></div>{tab === 'classes' ? <div className="form-grid"><label className="field"><span>Class <b>*</b></span><select value={className} onChange={(event) => setClassName(event.target.value)}>{schoolClassNames.map((name) => <option key={name}>{name}</option>)}</select></label><label className="field"><span>Arm name <b>*</b></span><input required maxLength={24} value={armName} onChange={(event) => setArmName(event.target.value)} placeholder="e.g. A" /></label></div> : <div className="form-grid"><label className="field"><span>Subject name <b>*</b></span><input autoFocus required maxLength={120} value={subjectName} onChange={(event) => setSubjectName(event.target.value)} placeholder="Enter subject name" /></label><label className="field"><span>Subject code</span><input maxLength={24} value={subjectCode} onChange={(event) => setSubjectCode(event.target.value)} placeholder="Optional" /></label><label className="field"><span>Subject category <b>*</b></span><select value={subjectCategory} onChange={(event) => setSubjectCategory(event.target.value as SubjectOption['category'])}><option value="general">General / common</option><option value="science">Science-specific</option><option value="arts">Arts-specific</option><option value="commerce" disabled={!demoMode}>Commerce-specific (local demo)</option></select></label></div>}<div className="catalog-form-actions"><button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div></form></section>}

    {tab === 'subjects' && <section className="panel allocation-panel" aria-labelledby="allocation-title">
      <div className="subject-stage-tabs" role="tablist" aria-label="School level subject groups">{([{ id: 'foundation', label: 'Early years & primary' }, { id: 'junior', label: 'Junior secondary · JSS1–JSS3' }, { id: 'senior', label: 'Senior secondary · SS1–SS3' }] as const).map((item) => <button type="button" role="tab" aria-selected={level === item.id} className={level === item.id ? 'selected' : ''} key={item.id} onClick={() => { setLevel(item.id); setAllocationError('') }}>{item.label}</button>)}</div>      <div className="panel-header allocation-heading"><div><h2 id="allocation-title">Class subject allocation</h2><p>Choose subjects for the selected school level and class.</p></div><label className="field allocation-class-select"><span>Class</span><select aria-label="Choose class for subject allocation" value={allocationClassId} onChange={(event) => { setAllocationClassId(event.target.value); setAllocationError('') }}><option value="">Select a class</option>{levelClasses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
      {demoMode && <div className="notice notice-soft allocation-demo-note" role="status"><Icon name="info" size={15} />This local demo stores allocation changes in this browser only; they are not school database records.</div>}
      {allocationError && <div className="notice notice-error" role="alert">{allocationError}</div>}
      {loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading subject allocations.</div> : !selectedClass ? <div className="table-empty"><h3>No class selected</h3><p>Add a class and arm before configuring its subjects.</p></div> : subjects.length === 0 ? <div className="table-empty"><h3>No subjects configured</h3><p>Add subjects to the catalogue before allocating them to {selectedClass.name}.</p></div> : <>
        <p className="allocation-guidance">A subject assigned to <strong>All students</strong> is shared across the class. Science and Arts assignments apply only to students on that pathway. A student’s pathway is independent of gender.</p>
        <div className="table-scroll allocation-table-wrap"><table className="data-table allocation-table"><thead><tr><th>Subject</th><th>Category</th>{allocationLanes(selectedClass.name).map((pathway) => <th key={pathway ?? 'all'}>{allocationLabel(pathway)}</th>)}</tr></thead><tbody>{subjects.map((subject) => <tr key={subject.id}><td><strong>{subject.name}</strong>{subject.code && <small className="allocation-code">{subject.code}</small>}</td><td><span className={`pathway-tag pathway-${subject.category}`}>{subject.category.replaceAll('_', ' ')}</span></td>{allocationLanes(selectedClass.name).map((pathway) => {
          const existing = classAllocations.find((item) => item.subjectId === subject.id && item.pathway === pathway)
          const key = allocationKey(subject.id, pathway)
          const busy = savingAllocation === key
          return <td key={pathway ?? 'all'}><div className="allocation-cell"><button type="button" className={`allocation-toggle ${existing ? 'is-assigned' : ''}`} aria-pressed={Boolean(existing)} aria-label={`${existing ? 'Remove' : 'Assign'} ${subject.name} ${allocationLabel(pathway)} for ${selectedClass.name}`} disabled={!canManage || savingAllocation !== ''} onClick={() => void toggleAllocation(subject, pathway)}>{busy ? <span className="spinner" /> : <><Icon name={existing ? 'check' : 'plus'} size={14} />{existing ? 'Assigned' : 'Assign'}</>}</button>{existing && <label className="allocation-required"><input type="checkbox" checked={existing.isRequired} disabled={!canManage || savingAllocation !== ''} onChange={() => void toggleAllocation(subject, pathway, !existing.isRequired)} /><span>Required</span></label>}</div></td>
        })}</tr>)}</tbody></table></div>
      </>}
      <div className="allocation-footer"><span>{selectedClass ? `${classAllocations.length} allocation${classAllocations.length === 1 ? '' : 's'} configured for ${selectedClass.name}` : 'Allocation settings are school-scoped.'}</span><span>Changes here never use gender to select a pathway.</span></div>
    </section>}

    <section className="panel data-panel"><div className="panel-header"><div><h2>{tab === 'classes' ? 'School classes' : 'Subject catalogue'}</h2><p>Classes are shown in school order with their enrolled student counts.</p></div><button className="icon-button" aria-label="Refresh catalogue" onClick={() => void refresh()}><Icon name="history" size={16} /></button></div>{loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading academic catalogue.</div> : tab === 'classes' ? classes.length === 0 ? <div className="table-empty"><h3>No classes configured</h3><p>Add the school’s JSS and SS class arms to begin academic setup.</p>{canManage && <button className="button button-secondary" onClick={() => setShowForm(true)}>Add first class arm</button>}</div> : <div className="catalog-class-grid">{classes.map((item) => <article className="catalog-class-card" key={item.id}><div className="catalog-class-icon"><Icon name="school" size={19} /></div><div className="catalog-class-title"><strong>{item.name}</strong><small>{levelBand(item.name) === 'foundation' ? 'Early years & primary' : levelBand(item.name) === 'junior' ? 'Junior secondary' : 'Senior secondary'}</small></div><span className="catalog-arm-count">{studentCounts[item.name.toUpperCase()] ?? 0} students</span><div className="catalog-arm-list">{item.arms.length ? item.arms.map((arm) => <span className="catalog-arm-chip" key={arm.id}>{arm.armName} · {studentArmCounts[item.name.toUpperCase() + '|' + arm.armName.toUpperCase()] ?? 0}</span>) : <span className="catalog-no-arms">No arms yet</span>}</div></article>)}</div> : subjects.length === 0 ? <div className="table-empty"><h3>No subjects configured</h3><p>Add subjects and categorize them for your school.</p>{canManage && <button className="button button-secondary" onClick={() => setShowForm(true)}>Add first subject</button>}</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Subject</th><th>Code</th><th>Category</th><th>Status</th></tr></thead><tbody>{subjects.map((subject) => <tr key={subject.id}><td><strong>{subject.name}</strong></td><td>{subject.code || '—'}</td><td><span className={`pathway-tag pathway-${subject.category}`}>{subject.category.replaceAll('_', ' ')}</span></td><td><span className={`status-tag ${subject.isActive ? 'status-active' : 'status-inactive'}`}><i />{subject.isActive ? 'Active' : 'Inactive'}</span></td></tr>)}</tbody></table></div>}</section>
  </div>
}
