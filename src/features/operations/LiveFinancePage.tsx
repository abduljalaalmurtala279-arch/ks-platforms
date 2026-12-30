import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { PageIntro } from '../../components/PageIntro'
import { listClassArms, listClasses, listSessions, listTerms, type ClassArmOption, type SessionOption, type TermOption } from '../../lib/schoolCatalog'
import { listStudents, type StudentRecord } from '../../lib/studentRepository'
import { requireSupabase } from '../../lib/supabase'

type Props = { schoolId: string; schoolName: string; canManage: boolean }
type Invoice = { id: string; student_id: string; academic_session_id: string; term_id: string | null; fee_item_id: string | null; invoice_number: string; amount_due_kobo: number; amount_paid_kobo: number; status: string; created_at: string }
type FeeItem = { id: string; name: string; amount_kobo: number; class_arm_id: string; academic_session_id: string; term_id: string | null; is_active: boolean }
type Payment = { id: string; invoice_id: string; student_id: string; reference: string; amount_kobo: number; status: string; created_at: string; payment_method?: string }
type Receipt = { id: string; payment_id: string; receipt_number: string; issued_at: string }
const money = (kobo: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(kobo / 100)

export function LiveFinancePage({ schoolId, schoolName, canManage }: Props) {
  const db = requireSupabase()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [feeItems, setFeeItems] = useState<FeeItem[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [arms, setArms] = useState<ClassArmOption[]>([])
  const [classes, setClasses] = useState<Array<{ id: string; name: string; sortOrder: number }>>([])
  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [terms, setTerms] = useState<TermOption[]>([])
  const [sessionId, setSessionId] = useState('')
  const [termId, setTermId] = useState('')
  const [armId, setArmId] = useState('')
  const [endArmId, setEndArmId] = useState('')
  const [pathway, setPathway] = useState('all')
  const [feeName, setFeeName] = useState('School fees')
  const [amountNaira, setAmountNaira] = useState('')
  const [dueOn, setDueOn] = useState('')
  const [paymentInvoiceId, setPaymentInvoiceId] = useState('')
  const [paymentStudentId, setPaymentStudentId] = useState('')
  const [studentLookup, setStudentLookup] = useState('')
  const [paymentAmountNaira, setPaymentAmountNaira] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank_transfer' | 'scholarship'>('cash')
  const [paymentReference, setPaymentReference] = useState('')
  const [paymentNote, setPaymentNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const currentTerms = terms.filter((item) => item.sessionId === sessionId)
  const currentInvoices = invoices.filter((item) => item.academic_session_id === sessionId && (!termId || item.term_id === termId))
  const byStudent = new Map(students.map((item) => [item.id, item]))
  const collections = payments.filter((item) => item.status === 'verified' && currentInvoices.some((invoice) => invoice.id === item.invoice_id)).reduce((sum, item) => sum + Number(item.amount_kobo), 0)
  const billed = currentInvoices.reduce((sum, item) => sum + Number(item.amount_due_kobo), 0)
  const outstanding = currentInvoices.reduce((sum, item) => sum + Math.max(0, Number(item.amount_due_kobo) - Number(item.amount_paid_kobo)), 0)
  const classSummary = useMemo(() => {
    const emptyTotals = () => ({ billed: 0, paid: 0, outstanding: 0, students: 0, unpaid: 0 })
    const groups = new Map<string, { billed: number; paid: number; outstanding: number; students: number; unpaid: number; armId: string }>(arms.map((arm) => [`${arm.className} · ${arm.armName}`, { ...emptyTotals(), armId: arm.id }]))
    for (const invoice of currentInvoices) {
      const student = byStudent.get(invoice.student_id); const label = student?.classLabel || 'Unassigned class'
      const current = groups.get(label) ?? { ...emptyTotals(), armId: student?.classArmId ?? '' }
      current.billed += Number(invoice.amount_due_kobo); current.paid += Number(invoice.amount_paid_kobo); current.outstanding += Math.max(0, Number(invoice.amount_due_kobo) - Number(invoice.amount_paid_kobo)); current.students += 1; if (Number(invoice.amount_paid_kobo) === 0) current.unpaid += 1
      groups.set(label, current)
    }
    return [...groups.entries()].map(([label, totals]) => [label, totals, feeItems.filter((item) => item.class_arm_id === totals.armId && item.academic_session_id === sessionId && (!termId || item.term_id === termId) && item.is_active)] as const).sort(([a], [b]) => a.localeCompare(b, 'en-NG', { numeric: true }))
  }, [arms, currentInvoices, students, feeItems, sessionId, termId])

  async function load() {
    const [invoiceResult, paymentResult, receiptResult, feeResult, studentRows, armRows, sessionRows, termRows, classRows] = await Promise.all([
      db.from('student_fee_invoices').select('id,student_id,academic_session_id,term_id,fee_item_id,invoice_number,amount_due_kobo,amount_paid_kobo,status,created_at').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(1000),
      db.from('fee_payments').select('id,invoice_id,student_id,reference,amount_kobo,status,created_at,payment_method').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(2000),
      db.from('receipts').select('id,payment_id,receipt_number,issued_at').eq('school_id', schoolId).order('issued_at', { ascending: false }).limit(2000),
      db.from('fee_items').select('id,name,amount_kobo,class_arm_id,academic_session_id,term_id,is_active').eq('school_id', schoolId).eq('is_active', true).limit(1000),
      listStudents(schoolId), listClassArms(schoolId), listSessions(schoolId), listTerms(schoolId), listClasses(schoolId),
    ])
    const failure = invoiceResult.error ?? paymentResult.error ?? receiptResult.error ?? feeResult.error
    if (failure) throw failure
    setInvoices((invoiceResult.data ?? []) as Invoice[]); setPayments((paymentResult.data ?? []) as Payment[]); setReceipts((receiptResult.data ?? []) as Receipt[]); setFeeItems((feeResult.data ?? []) as FeeItem[])
    setStudents(studentRows); setArms(armRows); setSessions(sessionRows); setTerms(termRows); setClasses(classRows.map(({ id, name, sortOrder }) => ({ id, name, sortOrder })))
    const current = sessionRows.find((item) => item.isCurrent) ?? sessionRows[0]
    if (current) setSessionId(current.id)
  }
  useEffect(() => { let alive = true; void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load school finance records.')).finally(() => { if (alive) setLoading(false) }); return () => { alive = false } }, [schoolId])
  useEffect(() => { const term = currentTerms.find((item) => item.isCurrent) ?? currentTerms[0]; setTermId(term?.id ?? '') }, [sessionId, terms])

  async function createInvoices(event: FormEvent) {
    event.preventDefault(); if (!canManage || !armId || !endArmId || !sessionId || !termId) return
    const match = amountNaira.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/)
    if (!match) { setError('Enter a fee amount in naira with up to two decimal places.'); return }
    const amountKobo = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
    if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) { setError('Fee amount must be a positive amount in kobo.'); return }
    const startClass = classes.find((item) => item.id === armId)?.name
    const endClass = classes.find((item) => item.id === endArmId)?.name
    const range = classes.filter((item) => item.sortOrder >= (classes.find((row) => row.id === armId)?.sortOrder ?? Infinity) && item.sortOrder <= (classes.find((row) => row.id === endArmId)?.sortOrder ?? -1)).map((item) => item.name)
    if (!startClass || !endClass || !range.length) { setError('Choose a valid starting and ending class.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      const { data, error: createError } = await db.rpc('issue_school_fee_range', { p_school_id: schoolId, p_fee_name: feeName.trim() || 'School fees', p_amount_kobo: amountKobo, p_session_id: sessionId, p_term_id: termId, p_start_class_id: armId, p_end_class_id: endArmId, p_pathway: pathway, p_due_on: dueOn || null })
      if (createError) throw createError
      const created = Number(data ?? 0)
      setNotice(`Fee schedule saved for ${startClass} through ${endClass}${pathway === 'all' ? '' : ` · ${pathway}`}. Created ${created} student invoice${created === 1 ? '' : 's'} for currently enrolled students.`)
      setAmountNaira(''); await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not create the class invoices.') } finally { setSaving(false) }
  }
  async function recordManualPayment(event: FormEvent) {
    event.preventDefault(); if (!canManage || !paymentInvoiceId) return
    const match = paymentAmountNaira.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/)
    if (!match) { setError('Enter a payment amount in naira with up to two decimal places.'); return }
    const amountKobo = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
    if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0) { setError('Payment amount must be positive.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      const { data, error: paymentError } = await db.rpc('record_manual_fee_payment', { p_school_id: schoolId, p_invoice_id: paymentInvoiceId, p_amount_kobo: amountKobo, p_method: paymentMethod, p_reference: paymentReference.trim() || null, p_note: paymentNote.trim() || null })
      if (paymentError) throw paymentError
      const result = Array.isArray(data) ? data[0] : data
      setNotice(`Payment verified and receipt ${result?.receipt_number ?? 'created'} issued.`)
      setPaymentAmountNaira(''); setPaymentReference(''); setPaymentNote(''); await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Manual payment could not be recorded.') } finally { setSaving(false) }
  }
  const receiptsByPayment = new Map(receipts.map((item) => [item.payment_id, item]))
  return <div className="page-content module-page" data-module="finance"><PageIntro kicker="LIVE SCHOOL FINANCE" title="Fees, collections and receipts" subtitle={`${schoolName} · invoice balances update from verified payments only`} />
    {error && <div className="notice notice-error operation-notice" role="alert">{error}</div>}{notice && <div className="notice notice-success operation-notice" role="status">{notice}</div>}
    {loading ? <section className="panel table-loading" role="status"><span className="spinner" /> Loading school fee records…</section> : <>
    <section className="panel data-panel"><div className="form-grid"><label className="field"><span>Academic session</span><select value={sessionId} onChange={(event) => setSessionId(event.target.value)}>{sessions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="field"><span>Term</span><select value={termId} onChange={(event) => setTermId(event.target.value)}>{currentTerms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div></section>
      <section className="metric-grid"><article className="metric-card operation-metric"><p className="metric-label">Billed</p><strong className="metric-value">{money(billed)}</strong><p className="metric-note">{currentInvoices.length} invoices</p></article><article className="metric-card operation-metric"><p className="metric-label">Verified collections</p><strong className="metric-value">{money(collections)}</strong><p className="metric-note">Paystack, cash and bank records</p></article><article className="metric-card operation-metric"><p className="metric-label">Outstanding balance</p><strong className="metric-value">{money(outstanding)}</strong><p className="metric-note">Current session and term</p></article></section>
      {canManage && <section className="panel data-panel"><div className="panel-header"><div><h2>Set school fees by class range</h2><p>Save the fee schedule even before students are registered. Existing active students receive an invoice automatically.</p></div></div><form className="operation-form" onSubmit={createInvoices}><div className="form-grid"><label className="field"><span>From class</span><select required value={armId} onChange={(event) => setArmId(event.target.value)}><option value="">Choose first class</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="field"><span>To class</span><select required value={endArmId} onChange={(event) => setEndArmId(event.target.value)}><option value="">Choose last class</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="field"><span>Senior pathway</span><select value={pathway} onChange={(event) => setPathway(event.target.value)}><option value="all">All eligible students</option><option value="science">Science</option><option value="arts">Arts</option><option value="commerce">Commerce</option></select></label><label className="field"><span>Fee name</span><input required value={feeName} onChange={(event) => setFeeName(event.target.value)} /></label><label className="field"><span>Amount per student (₦)</span><input required inputMode="decimal" value={amountNaira} onChange={(event) => setAmountNaira(event.target.value)} placeholder="e.g. 25000" /></label><label className="field"><span>Due date</span><input type="date" value={dueOn} onChange={(event) => setDueOn(event.target.value)} /></label></div><button className="button button-primary" disabled={saving}>{saving ? 'Saving fee schedule…' : 'Save class fee schedule'}</button></form></section>}
      {canManage && <section className="panel data-panel"><div className="panel-header"><div><h2>Record a payment and issue receipt</h2><p>Find the student by name or registration number, choose their open fee, then record cash, transfer or scholarship.</p></div></div><form className="operation-form" onSubmit={recordManualPayment}><div className="form-grid"><label className="field"><span>Search student</span><input value={studentLookup} onChange={(event) => setStudentLookup(event.target.value)} placeholder="Name or registration number" /></label><label className="field"><span>Student</span><select required value={paymentStudentId} onChange={(event) => { setPaymentStudentId(event.target.value); setPaymentInvoiceId('') }}><option value="">Select student</option>{[...new Set(currentInvoices.filter((item) => item.status !== 'paid' && item.status !== 'void' && `${byStudent.get(item.student_id)?.fullName ?? ''} ${byStudent.get(item.student_id)?.registrationNumber ?? ''}`.toLowerCase().includes(studentLookup.trim().toLowerCase())).map((item) => item.student_id))].map((id) => { const student = byStudent.get(id); return <option key={id} value={id}>{student?.fullName ?? 'Student'} · {student?.registrationNumber ?? ''}</option> })}</select></label><label className="field field-wide"><span>Fee / balance</span><select required value={paymentInvoiceId} onChange={(event) => setPaymentInvoiceId(event.target.value)}><option value="">Choose an open fee</option>{currentInvoices.filter((item) => item.student_id === paymentStudentId && item.status !== 'paid' && item.status !== 'void').map((item) => <option key={item.id} value={item.id}>{item.invoice_number} · balance {money(Number(item.amount_due_kobo)-Number(item.amount_paid_kobo))}</option>)}</select></label><label className="field"><span>Payment amount (₦)</span><input required inputMode="decimal" value={paymentAmountNaira} onChange={(event) => setPaymentAmountNaira(event.target.value)} /></label><label className="field"><span>Payment method</span><select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as typeof paymentMethod)}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="scholarship">Scholarship / waiver</option></select></label><label className="field"><span>Reference (optional)</span><input maxLength={120} value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} placeholder="Teller or internal reference" /></label><label className="field"><span>Note (optional)</span><input maxLength={300} value={paymentNote} onChange={(event) => setPaymentNote(event.target.value)} /></label></div><button className="button button-primary" disabled={saving || !paymentInvoiceId}>{saving ? 'Recording…' : 'Verify payment and issue receipt'}</button></form></section>}
      <section className="panel data-panel"><div className="panel-header"><div><h2>Collections by class arm</h2><p>Schedule amounts are visible even before students are registered. Collections use verified payment records.</p></div></div>{classSummary.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Class arm</th><th>Fee schedule</th><th>Invoices</th><th>Billed</th><th>Paid</th><th>Balance</th><th>Unpaid</th></tr></thead><tbody>{classSummary.map(([label, totals, schedules]) => <tr key={label}><td><strong>{label}</strong></td><td>{schedules.length ? schedules.map((item) => `${item.name}: ${money(Number(item.amount_kobo))}`).join(' · ') : '—'}</td><td>{totals.students}</td><td>{money(totals.billed)}</td><td>{money(totals.paid)}</td><td>{money(totals.outstanding)}</td><td>{totals.unpaid}</td></tr>)}</tbody></table></div> : <div className="table-empty"><h3>No class arms are available for this session and term</h3><p>Add class arms, then set a fee schedule for the class range.</p></div>}</section>
      <section className="panel data-panel"><div className="panel-header"><div><h2>Student balances</h2><p>Part payments are recorded separately. A receipt appears only after a payment is verified.</p></div></div>{currentInvoices.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Student</th><th>Class</th><th>Invoice</th><th>Due</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead><tbody>{currentInvoices.map((invoice) => { const student = byStudent.get(invoice.student_id); return <tr key={invoice.id}><td><strong>{student?.fullName ?? 'Student record'}</strong><small className="table-subline">{student?.registrationNumber ?? ''}</small></td><td>{student?.classLabel ?? '—'}</td><td>{invoice.invoice_number}</td><td>{money(Number(invoice.amount_due_kobo))}</td><td>{money(Number(invoice.amount_paid_kobo))}</td><td>{money(Math.max(0, Number(invoice.amount_due_kobo) - Number(invoice.amount_paid_kobo)))}</td><td><span className={`status-tag status-${invoice.status.replaceAll('_', '-')}`}><i />{invoice.status.replaceAll('_', ' ')}</span></td></tr> })}</tbody></table></div> : <div className="table-empty"><h3>No invoice records yet</h3><p>Invoices created by the school will appear here.</p></div>}</section>
      <section className="panel data-panel"><div className="panel-header"><div><h2>Verified and pending payments</h2><p>Each payment remains a separate record with its own receipt number.</p></div></div>{payments.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Date</th><th>Student</th><th>Reference</th><th>Invoice</th><th>Method</th><th>Amount</th><th>Status</th><th>Receipt</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id}><td>{new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(new Date(payment.created_at))}</td><td>{byStudent.get(payment.student_id)?.fullName ?? 'Student'}</td><td><code>{payment.reference}</code></td><td>{invoices.find((item) => item.id === payment.invoice_id)?.invoice_number ?? 'Invoice'}</td><td>{(payment.payment_method ?? 'paystack').replaceAll('_', ' ')}</td><td>{money(Number(payment.amount_kobo))}</td><td>{payment.status}</td><td>{receiptsByPayment.get(payment.id)?.receipt_number ?? 'Not issued'}</td></tr>)}</tbody></table></div> : <div className="table-empty"><h3>No payments recorded</h3><p>Paystack, cash and bank payment records will appear here once posted.</p></div>}</section>
    </>}</div>
}
