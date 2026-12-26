import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { paystackPaymentMatches } from '../_shared/paymentAmount.ts'

function equalHex(a: string, b: string) {
  if (a.length !== b.length) return false
  let difference = 0
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return difference === 0
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const secret = Deno.env.get('PAYSTACK_SECRET_KEY')
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!secret || !url || !serviceKey) return new Response('Payment service is not configured', { status: 503 })
  const raw = await req.text()
  const signature = req.headers.get('x-paystack-signature') ?? ''
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign'])
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw)))
  const expected = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  if (!equalHex(signature.toLowerCase(), expected)) return new Response('Invalid signature', { status: 401 })
  let event: { event?: string; data?: { reference?: string } }
  try { event = JSON.parse(raw) } catch { return new Response('Invalid event', { status: 400 }) }
  if (event.event !== 'charge.success') return new Response('Ignored', { status: 200 })
  const reference = event.data?.reference
  if (!reference) return new Response('Missing reference', { status: 400 })
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
  const { data: payment } = await admin.from('fee_payments').select('id,school_id,invoice_id,student_id,amount_kobo,currency,status').eq('reference', reference).maybeSingle()
  if (!payment) return new Response('Payment reference not found', { status: 404 })
  if (payment.status === 'verified') return new Response('Already processed', { status: 200 })
  const verifyResponse = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } })
  const verified = await verifyResponse.json().catch(() => null)
  const data = verified?.data
  if (!verifyResponse.ok || !verified?.status || !paystackPaymentMatches(data, {
    reference,
    amountKobo: Number(payment.amount_kobo),
    currency: payment.currency,
    paymentId: payment.id,
    schoolId: payment.school_id,
    invoiceId: payment.invoice_id,
    studentId: payment.student_id,
  })) {
    return new Response('Payment verification did not match the invoice', { status: 400 })
  }
  const { data: updated, error } = await admin.from('fee_payments').update({ status: 'verified', provider_transaction_id: data.id, verified_at: new Date().toISOString() }).eq('id', payment.id).eq('status', 'pending').select('id').maybeSingle()
  if (error) return new Response('Could not record verified payment', { status: 500 })
  if (!updated) {
    const { data: current, error: readError } = await admin.from('fee_payments').select('status').eq('id', payment.id).maybeSingle()
    if (readError) return new Response('Could not confirm payment state', { status: 500 })
    if (current?.status === 'verified') return new Response('Already processed', { status: 200 })
    return new Response('Payment is not awaiting verification', { status: 409 })
  }
  return new Response('Verified', { status: 200 })
})
