import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { loadSchoolCode, updateSchoolCode } from '../../lib/schoolCodeRepository'

export function SchoolCodeCard({ schoolId }: { schoolId: string }) {
  const [code, setCode] = useState('')
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void loadSchoolCode(schoolId).then((value) => {
      if (active) { setCode(value); setDraft(value) }
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'School code could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [schoolId])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setSaving(true)
    try {
      const updated = await updateSchoolCode(schoolId, draft)
      setCode(updated)
      setDraft(updated)
      setEditing(false)
      setMessage('School code updated. Share the new code with teachers and students who sign in away from the school website.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'School code could not be updated.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="panel school-code-card" aria-labelledby="school-code-heading">
    <div className="school-code-icon"><Icon name="lock" size={18} /></div>
    <div className="school-code-copy">
      <p className="section-kicker">PROPRIETOR CONTROL</p>
      <h2 id="school-code-heading">School sign-in code</h2>
      <p>Teachers and students use this code when signing in from the KS Core website.</p>
    </div>
    {loading ? <span className="school-code-loading" role="status">Loading code…</span> : editing ? <form className="school-code-edit" onSubmit={(event) => void save(event)}>
      <label className="field"><span>School code</span><input required maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" autoCapitalize="none" spellCheck={false} value={draft} onChange={(event) => setDraft(event.target.value.toLowerCase())} placeholder="scienceacademy" /><small>Lowercase letters and numbers. Use a hyphen between words.</small></label>
      <div className="school-code-actions"><button type="button" className="button button-secondary button-small" disabled={saving} onClick={() => { setDraft(code); setEditing(false); setError('') }}>Cancel</button><button type="submit" className="button button-primary button-small" disabled={saving}>{saving ? 'Saving…' : 'Save code'}</button></div>
    </form> : <div className="school-code-value-wrap"><code className="school-code-value">{code || 'Unavailable'}</code><button type="button" className="button button-secondary button-small" disabled={!code} onClick={() => { setDraft(code); setEditing(true); setMessage(''); setError('') }}><Icon name="settings" size={14} /> Change code</button></div>}
    {error && <p className="school-code-feedback notice-error" role="alert">{error}</p>}
    {message && <p className="school-code-feedback notice-success" role="status">{message}</p>}
  </section>
}

