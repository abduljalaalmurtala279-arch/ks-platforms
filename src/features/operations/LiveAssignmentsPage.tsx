import { useEffect, useState, type FormEvent } from 'react'
import { PageIntro } from '../../components/PageIntro'
import { requireSupabase } from '../../lib/supabase'
import { listTeacherAssignments, type TeacherAssignmentOption } from '../../lib/schoolCatalog'

type Props = { schoolId: string; schoolName: string; permissions: string[]; role: string }
type Row = { id: string; title: string; instructions: string; due_at: string | null; created_at: string; teacher_assignment_id: string; teacher_assignment?: { class_arms?: { name?: string; classes?: { name?: string } }; subjects?: { name?: string }; staff?: { full_name?: string } } }
const dueLabel = (value: string | null) => value ? new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(value)) : 'No due date'

export function LiveAssignmentsPage({ schoolId, schoolName, permissions, role }: Props) {
  const db = requireSupabase()
  const canManage = role === 'teacher' && permissions.includes('assignments.manage_assigned')
  const [rows, setRows] = useState<Row[]>([])
  const [scopes, setScopes] = useState<TeacherAssignmentOption[]>([])
  const [selectedScope, setSelectedScope] = useState('')
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function load() {
    setLoading(true); setError('')
    try {
      const [scopeRows, result] = await Promise.all([
        listTeacherAssignments(schoolId),
        db.from('school_assignments').select('id,title,instructions,due_at,created_at,teacher_assignment_id,teacher_assignment:teacher_assignments(class_arms(name,classes(name)),subjects(name),staff(full_name))').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(300),
      ])
      if (result.error) throw result.error
      setScopes(scopeRows); setRows((result.data ?? []) as unknown as Row[])
      setSelectedScope((current) => current || scopeRows.find((item) => item.isActive)?.id || '')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Assignments could not be loaded.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [schoolId])
  async function create(event: FormEvent) {
    event.preventDefault(); if (!canManage || !selectedScope) return
    setSaving(true); setError(''); setNotice('')
    try {
      const { error: insertError } = await db.from('school_assignments').insert({ school_id: schoolId, teacher_assignment_id: selectedScope, title: title.trim(), instructions: instructions.trim(), due_at: dueAt ? new Date(dueAt).toISOString() : null })
      if (insertError) throw insertError
      setTitle(''); setInstructions(''); setDueAt(''); setNotice('Assignment posted to the selected class.'); await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Assignment could not be posted.') }
    finally { setSaving(false) }
  }
  const visibleRows = canManage ? rows : rows.filter((row) => scopes.some((scope) => scope.id === row.teacher_assignment_id))
  return <div className="page-content module-page" data-module="assignments"><PageIntro kicker="CLASSROOM WORK" title="Assignments" subtitle={`${schoolName} · teacher posts and class assignment activity`} />
    {error && <div className="notice notice-error operation-notice" role="alert">{error}<button className="text-button" onClick={() => void load()}>Try again</button></div>}{notice && <div className="notice notice-success operation-notice" role="status">{notice}</div>}
    {canManage && <section className="panel data-panel"><div className="panel-header"><div><h2>Post an assignment</h2><p>Teachers can publish work for one assigned class and subject.</p></div></div><form className="operation-form" onSubmit={create}><div className="form-grid"><label className="field field-wide"><span>Class and subject</span><select required value={selectedScope} onChange={(event) => setSelectedScope(event.target.value)}><option value="">Choose a teacher assignment</option>{scopes.filter((item) => item.isActive).map((item) => <option key={item.id} value={item.id}>{item.classLabel} · {item.subjectName}</option>)}</select></label><label className="field field-wide"><span>Assignment title</span><input required maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} /></label><label className="field field-wide"><span>Instructions</span><textarea rows={4} maxLength={4000} value={instructions} onChange={(event) => setInstructions(event.target.value)} /></label><label className="field"><span>Due date</span><input type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} /></label></div><button className="button button-primary" disabled={saving || !scopes.length}>{saving ? 'Posting…' : 'Post assignment'}</button></form></section>}
    <section className="panel data-panel"><div className="panel-header"><div><h2>Posted assignments</h2><p>Assignments attached to this school’s class and subject records.</p></div><button className="button button-secondary button-small" onClick={() => void load()}>Refresh</button></div>{loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading assignments…</div> : visibleRows.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Assignment</th><th>Class</th><th>Subject</th><th>Teacher</th><th>Due</th><th>Posted</th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.id}><td><strong>{row.title}</strong>{row.instructions && <small className="table-subline">{row.instructions}</small>}</td><td>{row.teacher_assignment?.class_arms?.classes?.name ?? '—'}{row.teacher_assignment?.class_arms?.name ? ` · ${row.teacher_assignment.class_arms.name}` : ''}</td><td>{row.teacher_assignment?.subjects?.name ?? '—'}</td><td>{row.teacher_assignment?.staff?.full_name ?? '—'}</td><td>{dueLabel(row.due_at)}</td><td>{dueLabel(row.created_at)}</td></tr>)}</tbody></table></div> : <div className="table-empty"><h3>No assignments posted</h3><p>Teacher assignments and published class work will appear here.</p></div>}</section>
  </div>
}
