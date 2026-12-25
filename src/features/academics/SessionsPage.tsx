import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { PageIntro } from '../dashboard/DashboardPage'
import { createAcademicSession, createTerm, listSessions, listTerms, setCurrentAcademicSession, type SessionOption, type TermOption } from '../../lib/schoolCatalog'

type Props = { schoolId: string; canManage: boolean }
export function SessionsPage({ schoolId, canManage }: Props) {
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [terms, setTerms] = useState<TermOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [mode, setMode] = useState<'session' | 'term' | null>(null)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [startsOn, setStartsOn] = useState('')
  const [endsOn, setEndsOn] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [termSequence, setTermSequence] = useState(1)

  async function refresh() {
    setLoading(true); setError('')
    try { const [sessionRows, termRows] = await Promise.all([listSessions(schoolId), listTerms(schoolId)]); setSessions(sessionRows); setTerms(termRows); setSessionId((current) => current || sessionRows.find((item) => item.isCurrent)?.id || sessionRows[0]?.id || '') }
    catch { setError('Academic sessions and terms could not be loaded. Check your connection and permissions.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [schoolId])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!canManage) return
    setSaving(true); setError('')
    try {
      if (mode === 'session') await createAcademicSession(schoolId, name, startsOn, endsOn)
      else if (mode === 'term') await createTerm(schoolId, sessionId, name, termSequence)
      setName(''); setStartsOn(''); setEndsOn(''); setMode(null)
      setNotice(mode === 'session' ? 'Academic session created.' : 'Term added to the session.');
      await refresh(); window.setTimeout(() => setNotice(''), 3200)
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'The academic record could not be saved.') }
    finally { setSaving(false) }
  }
  async function makeCurrent(id: string) {
    setError('')
    try { await setCurrentAcademicSession(schoolId, id); await refresh(); setNotice('Current academic session updated.'); window.setTimeout(() => setNotice(''), 3200) }
    catch { setError('The current session could not be changed. Check your academic permissions.') }
  }

  return <div className="page-content"><PageIntro kicker="ACADEMIC CALENDAR" title="Sessions & terms" subtitle="Set up school years and their term sequence." action={canManage && <div className="page-action-pair"><button className="button button-secondary" onClick={() => { setName(''); setMode('term') }}><Icon name="plus" size={15} /> Add term</button><button className="button button-primary" onClick={() => { setName(''); setMode('session') }}><Icon name="plus" size={15} /> Add session</button></div>} />
    {error && <div className="notice notice-error" role="alert">{error}</div>}{notice && <div className="notice notice-success" role="status">{notice}</div>}
    {mode && canManage && <section className="panel catalog-form-panel"><form className="catalog-form" onSubmit={submit}><div className="catalog-form-heading"><div><h2>{mode === 'session' ? 'Create academic session' : 'Add a term'}</h2><p>These dates and labels are configured by the school.</p></div><button type="button" className="icon-button" aria-label="Close form" onClick={() => setMode(null)}><Icon name="close" size={17} /></button></div><div className="form-grid">{mode === 'term' && <label className="field"><span>Academic session <b>*</b></span><select required value={sessionId} onChange={(event) => setSessionId(event.target.value)}><option value="">Select a session</option>{sessions.map((session) => <option key={session.id} value={session.id}>{session.name}{session.isCurrent ? ' · Current' : ''}</option>)}</select></label>}<label className="field"><span>{mode === 'session' ? 'Session name' : 'Term name'} <b>*</b></span><input required maxLength={mode === 'session' ? 24 : 60} value={name} onChange={(event) => setName(event.target.value)} placeholder={mode === 'session' ? 'e.g. 2026/2027' : 'e.g. First Term'} /></label>{mode === 'session' ? <><label className="field"><span>Start date</span><input type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} /></label><label className="field"><span>End date</span><input type="date" value={endsOn} onChange={(event) => setEndsOn(event.target.value)} /></label></> : <label className="field"><span>Sequence <b>*</b></span><select value={termSequence} onChange={(event) => setTermSequence(Number(event.target.value))}>{[1,2,3].map((number) => <option key={number} value={number}>{number}</option>)}</select></label>}</div><div className="catalog-form-actions"><button type="button" className="button button-secondary" onClick={() => setMode(null)}>Cancel</button><button className="button button-primary" disabled={saving || (mode === 'term' && !sessionId)}>{saving ? 'Saving…' : 'Save changes'}</button></div></form></section>}
    {loading ? <div className="panel table-loading"><span className="spinner" /> Loading sessions and terms.</div> : <><section className="panel data-panel"><div className="panel-header"><div><h2>Academic sessions</h2><p>{sessions.length} configured</p></div><button className="icon-button" aria-label="Refresh sessions" onClick={() => void refresh()}><Icon name="history" size={16} /></button></div>{sessions.length === 0 ? <div className="table-empty"><h3>No sessions configured</h3><p>Add an academic session before placing students or opening a term.</p>{canManage && <button className="button button-secondary" onClick={() => setMode('session')}>Create first session</button>}</div> : <div className="session-list">{sessions.map((session) => <article className="session-card" key={session.id}><span className={`session-indicator ${session.isCurrent ? 'current' : ''}`}><Icon name={session.isCurrent ? 'check' : 'calendar'} size={17} /></span><div className="session-info"><strong>{session.name}</strong><small>{session.isCurrent ? 'Current session' : 'Academic session'} · {terms.filter((term) => term.sessionId === session.id).length} terms</small></div>{session.isCurrent ? <span className="status-tag status-active"><i />Current</span> : canManage && <button className="button button-secondary" onClick={() => void makeCurrent(session.id)}>Make current</button>}</article>)}</div>}</section>
    <section className="panel data-panel terms-panel"><div className="panel-header"><div><h2>Terms</h2><p>Ordered within each academic session</p></div></div>{terms.length === 0 ? <div className="table-empty"><h3>No terms added yet</h3><p>Add the terms your school uses to each academic session.</p></div> : <div className="table-scroll"><table className="data-table"><thead><tr><th>Session</th><th>Term</th><th>Sequence</th><th>Status</th></tr></thead><tbody>{terms.map((term) => <tr key={term.id}><td>{term.sessionName}</td><td><strong>{term.name}</strong></td><td>{term.sequence}</td><td><span className={`status-tag ${term.isCurrent ? 'status-active' : 'status-inactive'}`}><i />{term.isCurrent ? 'Current' : 'Configured'}</span></td></tr>)}</tbody></table></div>}</section></>}
  </div>
}
