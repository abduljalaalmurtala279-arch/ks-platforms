import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../../components/Icon'
import { supabase } from '../../lib/supabase'

export function SchoolReviewPrompt({ schoolId, schoolName, userId, reviewerName }: { schoolId: string; schoolName: string; userId: string; reviewerName: string }) {
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(5)
  const [publicName, setPublicName] = useState(reviewerName.includes('@') ? 'School administrator' : reviewerName)
  const [review, setReview] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase || !schoolId || !userId) return
    const visitKey = `ks.review.session.${schoolId}.${userId}`
    const countKey = `ks.review.visits.${schoolId}.${userId}`
    if (window.sessionStorage.getItem(visitKey)) return
    window.sessionStorage.setItem(visitKey, '1')
    const visits = Number(window.localStorage.getItem(countKey) ?? 0) + 1
    window.localStorage.setItem(countKey, String(visits))
    if (visits < 3) return
    let active = true
    void supabase.from('school_reviews').select('id').eq('school_id', schoolId).maybeSingle().then(({ data, error: queryError }) => {
      if (active && !queryError && !data) setOpen(true)
    })
    return () => { active = false }
  }, [schoolId, userId])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setMessage('')
    const { error: insertError } = await supabase.from('school_reviews').insert({ school_id: schoolId, public_school_name: schoolName, reviewer_display_name: publicName.trim(), rating, review_text: review.trim() })
    setBusy(false)
    if (insertError) { setError('Your review could not be saved. Please try again or contact KS Core support.'); return }
    setMessage('Thank you. Your review is saved and will appear on the public website after review.')
    window.setTimeout(() => setOpen(false), 2400)
  }

  if (!open) return null
  return <div className="review-modal-backdrop"><section className="review-modal" role="dialog" aria-modal="true" aria-labelledby="school-review-title"><button className="review-dismiss" type="button" aria-label="Remind me later" onClick={() => setOpen(false)}><Icon name="close" size={17} /></button><p className="section-kicker">SCHOOL FEEDBACK</p><h2 id="school-review-title">How is KS Core working for your school?</h2><p>Your feedback helps other schools understand the platform. Reviews are shown publicly only after approval.</p><form onSubmit={(event) => void submit(event)}><label className="field"><span>Name shown publicly</span><input required minLength={2} maxLength={160} value={publicName} onChange={(event) => setPublicName(event.target.value)} /></label><label className="field"><span>Rating</span><select value={rating} onChange={(event) => setRating(Number(event.target.value))}>{[5,4,3,2,1].map((value) => <option value={value} key={value}>{value} out of 5</option>)}</select></label><label className="field"><span>Your review</span><textarea required minLength={20} maxLength={1200} rows={4} value={review} onChange={(event) => setReview(event.target.value)} placeholder="Share your experience with KS Core" /></label>{error && <div className="notice notice-error" role="alert">{error}</div>}{message && <div className="notice notice-success" role="status">{message}</div>}<button className="button button-primary public-register-submit" disabled={busy}>{busy ? 'Saving review…' : 'Submit for review'}</button></form><button className="text-link review-later" type="button" onClick={() => setOpen(false)}>Maybe later</button></section></div>
}
