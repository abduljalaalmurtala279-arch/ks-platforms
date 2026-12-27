import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { supabase } from '../../lib/supabase'

type Review = { id: string; school_id: string; public_school_name: string; reviewer_display_name: string; rating: number; review_text: string; status: 'pending' | 'published' | 'rejected'; created_at: string }

export function SchoolReviewsPage() {
  const [rows, setRows] = useState<Review[]>([])
  const [filter, setFilter] = useState<'pending' | 'published' | 'rejected'>('pending')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const refresh = useCallback(async () => {
    if (!supabase) return
    setLoading(true); setError('')
    const { data, error: queryError } = await supabase.from('school_reviews').select('id,school_id,public_school_name,reviewer_display_name,rating,review_text,status,created_at').eq('status', filter).order('created_at', { ascending: false })
    if (queryError) setError('School reviews are unavailable. Confirm the school_reviews migration and platform administrator access.')
    else setRows((data ?? []) as Review[])
    setLoading(false)
  }, [filter])
  useEffect(() => { void refresh() }, [refresh])

  async function moderate(id: string, status: 'published' | 'rejected') {
    if (!supabase) return
    setBusyId(id); setError(''); setNotice('')
    const { error: updateError } = await supabase.from('school_reviews').update({ status }).eq('id', id)
    setBusyId('')
    if (updateError) { setError('The review status could not be changed.'); return }
    setNotice(status === 'published' ? 'Review approved and visible on the public KS Core website.' : 'Review rejected and kept out of the public website.')
    await refresh()
  }

  return <div className="page-content"><div className="module-heading"><div className="module-heading-icon"><Icon name="chat" size={21} /></div><div><p className="section-kicker">PLATFORM COMMUNITY</p><h1>School reviews</h1><p>Review feedback before it appears on the public KS Core website.</p></div></div><section className="panel data-panel"><div className="panel-header"><div><h2>Review queue</h2><p>Only platform administrators can publish or reject reviews.</p></div><label className="field review-filter"><span>Show</span><select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}><option value="pending">Pending</option><option value="published">Published</option><option value="rejected">Rejected</option></select></label></div>{error && <div className="notice notice-error" role="alert">{error}</div>}{notice && <div className="notice notice-success" role="status">{notice}</div>}{loading ? <div className="table-loading" role="status"><span className="spinner" /> Loading school reviews.</div> : rows.length === 0 ? <div className="table-empty"><span className="empty-icon"><Icon name="chat" size={20} /></span><h3>No {filter} reviews</h3><p>When schools submit feedback, it will appear here for moderation.</p></div> : <div className="platform-review-list">{rows.map((row) => <article className="platform-review" key={row.id}><header><div><strong>{row.public_school_name}</strong><small>From {row.reviewer_display_name} · {new Date(row.created_at).toLocaleDateString('en-NG')}</small></div><span className="review-rating">{'★'.repeat(row.rating)}{'☆'.repeat(5 - row.rating)}</span></header><p>{row.review_text}</p><footer><span className={`status-tag status-${row.status}`}><i />{row.status}</span>{filter === 'pending' && <div className="page-action-pair"><button className="button button-secondary button-small" disabled={busyId === row.id} onClick={() => void moderate(row.id, 'rejected')}>Reject</button><button className="button button-primary button-small" disabled={busyId === row.id} onClick={() => void moderate(row.id, 'published')}>{busyId === row.id ? 'Saving…' : 'Approve & publish'}</button></div>}</footer></article>)}</div>}</section></div>
}
