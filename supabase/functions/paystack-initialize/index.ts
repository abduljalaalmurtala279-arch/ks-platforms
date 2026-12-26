import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { paystackPaymentIdentityMatches, paystackPaymentMatches, validatePaymentAmount } from '../_shared/paymentAmount.ts'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const secret = Deno.env.get('PAYSTACK_SECRET_KEY')
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!secret || !url || !serviceKey || !anonKey) return json({ error: 'Payment service is not configured' }, 503)
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Sign in required' }, 401)
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } })
  const { data: auth, error: authError } = await admin.auth.getUser(token)
  const user = auth?.user
  if (authError || !user) return json({ error: 'Invalid session' }, 401)
  let body: { school_id?: string; invoice_id?: string; amount_kobo?: unknown }
  try { body = await req.json() } catch { return json({ error: 'Invalid request body' }, 400) }
  if (!body.school_id || !body.invoice_id || !user.email) return json({ error: 'School, invoice, and account email are required' }, 400)
  if (body.amount_kobo === undefined) return json({ error: 'Choose a payment amount in kobo' }, 400)

  const { data: invoice } = await admin.from('student_fee_invoices').select('id,school_id,student_id,amount_due_kobo,amount_paid_kobo,currency,status').eq('school_id', body.school_id).eq('id', body.invoice_id).maybeSingle()
  if (!invoice || invoice.status === 'void') return json({ error: 'Invoice not found' }, 404)
  const { data: student } = await admin.from('students').select('id,user_id').eq('school_id', invoice.school_id).eq('id', invoice.student_id).maybeSingle()
  const isStudent = student?.user_id === user.id
  const { data: canManage, error: permissionError } = await caller.rpc('has_school_permission', { p_school_id: invoice.school_id, p_permission_key: 'finance.manage' })
  if (permissionError) return json({ error: 'Could not verify school finance permissions' }, 503)
  if (!isStudent && !canManage) return json({ error: 'Not permitted to pay this school invoice' }, 403)
  const { data: account } = await admin.from('school_payment_accounts').select('subaccount_code,active,settlement_verified').eq('school_id', invoice.school_id).maybeSingle()
  if (!account?.active || !account.settlement_verified) return json({ error: 'This school payment account is not verified for payments' }, 409)
  const amountValidation = validatePaymentAmount(body.amount_kobo, Number(invoice.amount_due_kobo), Number(invoice.amount_paid_kobo))
  if (!amountValidation.ok) {
    const status = amountValidation.error === 'invalid_amount' ? 400 : 409
    const message = amountValidation.error === 'invalid_amount'
      ? 'Payment amount must be a positive whole number of kobo'
      : amountValidation.error === 'amount_exceeds_balance'
        ? 'Payment amount exceeds the outstanding invoice balance'
        : 'Invoice has no outstanding balance'
    return json({ error: message }, status)
  }
  const amount = amountValidation.amountKobo
  const { data: olderPending, error: pendingReadError } = await admin.from('fee_payments')
    .select('id,school_id,invoice_id,student_id,reference,amount_kobo,currency')
    .eq('school_id', invoice.school_id).eq('invoice_id', invoice.id).eq('status', 'pending')
    .lte('created_at', new Date(Date.now() - 15 * 60_000).toISOString()).limit(20)
  if (pendingReadError) return json({ error: 'Could not check an earlier payment attempt' }, 503)
  for (const pendingPayment of olderPending ?? []) {
    const verifyResponse = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(pendingPayment.reference)}`, { headers: { Authorization: `Bearer ${secret}` } })
    const verified = await verifyResponse.json().catch(() => null)
    const providerData = verified?.data
    const expectedPayment = {
      reference: pendingPayment.reference,
      amountKobo: Number(pendingPayment.amount_kobo),
      currency: pendingPayment.currency,
      paymentId: pendingPayment.id,
      schoolId: pendingPayment.school_id,
      invoiceId: pendingPayment.invoice_id,
      studentId: pendingPayment.student_id,
    }
    if (!verifyResponse.ok || !verified?.status || !paystackPaymentIdentityMatches(providerData, expectedPayment)) {
      return json({ error: 'An earlier payment is still being confirmed. Please retry shortly.' }, 409)
    }
    if (paystackPaymentMatches(providerData, expectedPayment)) {
      const { error } = await admin.from('fee_payments').update({ status: 'verified', provider_transaction_id: providerData.id, verified_at: new Date().toISOString() }).eq('id', pendingPayment.id).eq('status', 'pending')
      if (error) return json({ error: 'An earlier payment could not be reconciled yet' }, 409)
    } else if (providerData.status === 'failed' || providerData.status === 'abandoned') {
      const { error } = await admin.from('fee_payments').update({ status: 'failed' }).eq('id', pendingPayment.id).eq('status', 'pending')
      if (error) return json({ error: 'An earlier payment could not be closed yet' }, 409)
    } else {
      return json({ error: 'An earlier payment is still pending at Paystack. Please retry shortly.' }, 409)
    }
  }
  const { data: reservations, error: reservationError } = await admin.rpc('reserve_school_payment', {
    p_school_id: invoice.school_id,
    p_invoice_id: invoice.id,
    p_user_id: user.id,
    p_amount_kobo: amount,
  })
  const reservation = Array.isArray(reservations) ? reservations[0] : reservations
  if (reservationError || !reservation?.payment_id || !reservation?.reference) {
    return json({ error: reservationError?.message ?? 'Could not reserve this invoice payment. Refresh the balance and try again.' }, 409)
  }
  const reference = reservation.reference as string
  const paymentId = reservation.payment_id as string
  const response = await fetch('https://api.paystack.co/transaction/initialize', { method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: user.email, amount, currency: 'NGN', reference, subaccount: account.subaccount_code, bearer: 'account', metadata: { payment_id: paymentId, school_id: invoice.school_id, invoice_id: invoice.id, student_id: invoice.student_id } }) })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result?.status || !result?.data?.authorization_url) {
    // An initialize timeout or malformed response is not proof that Paystack
    // failed. Verify the reference before releasing this reservation.
    const verifyResponse = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } })
    const verification = await verifyResponse.json().catch(() => null)
    const verifiedPayment = verification?.data
    const expectedPayment = { reference, amountKobo: amount, currency: 'NGN', paymentId, schoolId: invoice.school_id, invoiceId: invoice.id, studentId: invoice.student_id }
    if (verifyResponse.ok && verification?.status && paystackPaymentMatches(verifiedPayment, expectedPayment)) {
      const { error } = await admin.from('fee_payments').update({ status: 'verified', provider_transaction_id: verifiedPayment.id, verified_at: new Date().toISOString() }).eq('id', paymentId).eq('status', 'pending')
      if (error) return json({ error: 'Paystack confirmed payment, but reconciliation is still processing. Refresh your fee records shortly.' }, 503)
      return json({ error: 'Paystack confirmed this payment. Refresh your fee records before trying again.' }, 409)
    }
    if (verifyResponse.ok && verification?.status && paystackPaymentIdentityMatches(verifiedPayment, expectedPayment) && (verifiedPayment.status === 'failed' || verifiedPayment.status === 'abandoned')) {
      const { error } = await admin.from('fee_payments').update({ status: 'failed' }).eq('id', paymentId).eq('status', 'pending')
      if (error) return json({ error: 'Paystack reports a failed attempt, but it could not be closed yet. Refresh and retry shortly.' }, 503)
    }
    return json({ error: 'Paystack could not initialize this payment' }, 502)
  }
  return json({ authorization_url: result.data.authorization_url, reference })
})
