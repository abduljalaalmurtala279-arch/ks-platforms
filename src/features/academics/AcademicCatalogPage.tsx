import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../dashboard/DashboardPage'
import { createClassArm, createSubject, listClasses, listSubjects, type SubjectOption } from '../../lib/schoolCatalog'

type Props = { schoolId: string; canManage: boolean; initialTab?: Tab }
type Tab = 'classes' | 'subjects'

export function AcademicCatalogPage({ schoolId, canManage, initialTab = 'classes' }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab)
  const [classes, setClasses] = useState<Array<{ id: string; name: string; sortOrder: number; arms: Array<{ id: string; className: string; armName: string }> }>>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [className, setClassName] = useState('JSS1')
  const [armName, setArmName] = useState('')
  const [subjectName, setSubjectName] = useState('')
  const [subjectCode, setSubjectCode] = useState('')
  const [subjectCategory, setSubjectCategory] = useState<SubjectOption['category']>('general')

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const [classRows, subjectRows] = await Promise.all([listClasses(schoolId), listSubjects(schoolId)])
      setClasses(classRows)
      setSubjects(subjectRows)
    } catch {
      setError('The academic catalogue could not be loaded. Check the connection and your school permissions.')
    } finally { setLoading(false) }
  }

  useEffect(() => { void refresh() }, [schoolId])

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

  return <div className="page-content">
    <PageIntro kicker="ACADEMIC SETUP" title={tab === 'classes' ? 'Classes & arms' : 'Subjects'} subtitle="Configure the class structure and subject catalogue for this school." action={canManage ? <button className="button button-primary" onClick={() => { setError(''); setShowForm(true) }}><Icon name="plus" size={16} />{tab === 'classes' ? 'Add class arm' : 'Add subject'}</button> : undefined} />
    <div className="catalog-tabs" role="tablist" aria-label="Academic catalogue"><button role="tab" aria-selected={tab === 'classes'} className={tab === 'classes' ? 'catalog-tab active' : 'catalog-tab'} onClick={() => { setTab('classes'); setShowForm(false); setError('') }}>Classes & arms</button><button role="tab" aria-selected={tab === 'subjects'} className={tab === 'subjects' ? 'catalog-tab active' : 'catalog-tab'} onClick={() => { setTab('subjects'); setShowForm(false); setError('') }}>Subjects</button></div>
    {error && <div className="notice notice-error" role="alert">{error} <button className="text-button" onClick={() => void refresh()}>Retry</button></div>}
    {success && <div className="notice notice-success" role="status">{success}</div>}
    {showForm && canManage && <section className="panel catalog-form-panel"><form className="catalog-form" onSubmit={submit}><div className="catalog-form-heading"><div><h2>{tab === 'classes' ? 'Add a class arm' : 'Add a subject'}</h2><p>Changes apply to {tab === 'classes' ? 'this school’s class structure' : 'this school’s subject catalogue'}.</p></div><button type="button" className="icon-button" aria-label="Close form" onClick={() => setShowForm(false)}><Icon name="close" size={17} /></button></div>{tab === 'classes' ? <div className="form-grid"><label className="field"><span>Class <b>*</b></span><select value={className} onChange={(event) => setClassName(event.target.value)}>{['JSS1','JSS2','JSS3','SS1','SS2','SS3'].map((name) => <option key={name}>{name}</option>)}</select></label><label className="field"><span>Arm name <b>*</b></span><input required maxLength={24} value={armName} onChange={(event) => setArmName(event.target.value)} placeholder="e.g. A" /></label></div> : <div className="form-grid"><label className="field"><span>Subject name <b>*</b></span><input autoFocus required maxLength={120} value={subjectName} onChange={(event) => setSubjectName(event.target.value)} placeholder="Enter subject name" /></label><label className="field"><span>Subject code</span><input maxLength={24} value={subjectCode} onChange={(event) => setSubjectCode(event.target.value)} placeholder="Optional" /></label><label className="field"><span>Subject category <b>*</b></span><select value={subjectCategory} onChange={(event) => setSubjectCategory(event.target.value as SubjectOption['category'])}><option value="general">General / common</option><option value="shared">Shared</option><option value="science">Science-specific</option><option value="arts">Arts-specific</option></select></label></div>}<div className="catalog-form-actions"><button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div></form></section>}
    <section className="panel data-panel"><div className="panel-header"><div><h2>{tab === 'classes' ? 'School classes' : 'Subject catalogue'}</h2><p>These records belong to this school.</p></div><button className="icon-button" aria-label="Refresh catalogue" onClick={() => void refresh()}><Icon name="history" size={16} /></button></div>{loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading academic catalogue.</div> : tab === 'classes' ? classes.length === 0 ? <div className="table-empty"><h3>No classes configured</h3><p>Add the school’s JSS and SS class arms to begin academic setup.</p>{canManage && <button className="button button-secondary" onClick={() => setShowForm(true)}>Add first class arm</button>}</div> : <div className="catalog-class-grid">{classes.map((item) => <article className="catalog-class-card" key={item.id}><div className="catalog-class-icon"><Icon name="school" size={19} /></div><div className="catalog-class-title"><strong>{item.name}</strong><small>{item.name.startsWith('JSS') ? 'Junior secondary' : 'Senior secondary'}</small></div><span className="catalog-arm-count">{item.arms.length} {item.arms.length === 1 ? 'arm' : 'arms'}</span><div className="catalog-arm-list">{item.arms.length ? item.arms.map((arm) => <span className="catalog-arm-chip" key={arm.id}>{arm.armName}</span>) : <span className="catalog-no-arms">No arms yet</span>}</div></article>)}</div> : subjects.length === 0 ? <div className="table-empty"><h3>No subjects configured</h3><p>Add subjects and categorize them for your school’s allocation setup.</p>{canManage && <button className="button button-secondary" onClick={() => setShowForm(true)}>Add first subject</button>}</div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Subject</th><th>Code</th><th>Category</th><th>Status</th></tr></thead><tbody>{subjects.map((subject) => <tr key={subject.id}><td><strong>{subject.name}</strong></td><td>{subject.code || '—'}</td><td><span className={`pathway-tag pathway-${subject.category}`}>{subject.category}</span></td><td><span className={`status-tag ${subject.isActive ? 'status-active' : 'status-inactive'}`}><i />{subject.isActive ? 'Active' : 'Inactive'}</span></td></tr>)}</tbody></table></div>}</section>
  </div>
}
