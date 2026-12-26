import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  const secret = Deno.env.get('PAYSTACK_SECRET_KEY')
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!secret || !url || !serviceKey) return json({ error: 'Payment service is not configured' }, 503)
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'Sign in required' }, 401)
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
  const { data: auth, error: authError } = await admin.auth.getUser(token)
  const user = auth?.user
  if (authError || !user) return json({ error: 'Invalid session' }, 401)
  let body: { school_id?: string; invoice_id?: string }
  try { body = await req.json() } catch { return json({ error: 'Invalid request body' }, 400) }
  if (!body.school_id || !body.invoice_id || !user.email) return json({ error: 'School, invoice, and account email are required' }, 400)

  const { data: invoice } = await admin.from('student_fee_invoices').select('id,school_id,student_id,amount_due_kobo,amount_paid_kobo,currency,status').eq('school_id', body.school_id).eq('id', body.invoice_id).maybeSingle()
  if (!invoice || invoice.status === 'void') return json({ error: 'Invoice not found' }, 404)
  const { data: student } = await admin.from('students').select('id,user_id').eq('school_id', invoice.school_id).eq('id', invoice.student_id).maybeSingle()
  const isStudent = student?.user_id === user.id
  const { data: membership } = await admin.from('school_memberships').select('role_id,roles!inner(role_key)').eq('school_id', invoice.school_id).eq('user_id', user.id).eq('status', 'active').maybeSingle()
  let canManage = false
  if (membership?.role_id) {
    const { data: grant } = await admin.from('school_role_permissions').select('allowed').eq('school_id', invoice.school_id).eq('role_id', membership.role_id).eq('permission_key', 'finance.manage').maybeSingle()
    canManage = grant?.allowed === true
  }
  if (!isStudent && !canManage) return json({ error: 'Not permitted to pay this school invoice' }, 403)
  const { data: account } = await admin.from('school_payment_accounts').select('subaccount_code,active,settlement_verified').eq('school_id', invoice.school_id).maybeSingle()
  if (!account?.active || !account.settlement_verified) return json({ error: 'This school payment account is not verified for payments' }, 409)
  const amount = Number(invoice.amount_due_kobo) - Number(invoice.amount_paid_kobo)
  if (!Number.isSafeInteger(amount) || amount <= 0) return json({ error: 'Invoice has no outstanding balance' }, 409)
  const { data: pending } = await admin.from('fee_payments').select('id').eq('school_id', invoice.school_id).eq('invoice_id', invoice.id).eq('status', 'pending').gte('created_at', new Date(Date.now() - 15 * 60_000).toISOString()).limit(1)
  if (pending?.length) return json({ error: 'A payment is already being processed for this invoice. Please wait and check again.' }, 409)
  const reference = `KSC-${crypto.randomUUID().replaceAll('-', '')}`
  const { data: payment, error: insertError } = await admin.from('fee_payments').insert({ school_id: invoice.school_id, invoice_id: invoice.id, student_id: invoice.student_id, reference, amount_kobo: amount, currency: 'NGN' }).select('id').single()
  if (insertError || !payment) return json({ error: 'Could not create payment attempt' }, 500)
  const response = await fetch('https://api.paystack.co/transaction/initialize', { method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: user.email, amount, currency: 'NGN', reference, subaccount: account.subaccount_code, bearer: 'account', metadata: { payment_id: payment.id, school_id: invoice.school_id, invoice_id: invoice.id, student_id: invoice.student_id } }) })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result?.status || !result?.data?.authorization_url) {
    await admin.from('fee_payments').update({ status: 'failed' }).eq('id', payment.id).eq('status', 'pending')
    return json({ error: 'Paystack could not initialize this payment' }, 502)
  }
  return json({ authorization_url: result.data.authorization_url, reference })
})
