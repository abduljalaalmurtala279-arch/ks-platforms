import test from 'node:test'
import assert from 'node:assert/strict'
import { paystackPaymentMatches, validatePaymentAmount } from '../supabase/functions/_shared/paymentAmount.ts'

test('allows a positive partial payment in kobo within the remaining balance', () => {
  assert.deepEqual(validatePaymentAmount(4_000_000, 10_000_000, 0), {
    ok: true,
    amountKobo: 4_000_000,
    outstandingKobo: 10_000_000,
  })
  assert.deepEqual(validatePaymentAmount(3_000_000, 10_000_000, 4_000_000), {
    ok: true,
    amountKobo: 3_000_000,
    outstandingKobo: 6_000_000,
  })
})

test('allows the exact remaining balance and rejects overpayment', () => {
  assert.equal(validatePaymentAmount(3_000_000, 10_000_000, 7_000_000).ok, true)
  assert.deepEqual(validatePaymentAmount(3_000_001, 10_000_000, 7_000_000), {
    ok: false,
    error: 'amount_exceeds_balance',
  })
})

test('rejects zero, negative, fractional and unsafe amounts', () => {
  for (const invalid of [0, -1, 1.2, Number.MAX_SAFE_INTEGER + 1, '100']) {
    assert.deepEqual(validatePaymentAmount(invalid, 10_000_000, 0), { ok: false, error: 'invalid_amount' })
  }
})

test('rejects paid, invalid or exhausted invoices', () => {
  assert.deepEqual(validatePaymentAmount(1, 10_000_000, 10_000_000), { ok: false, error: 'invoice_not_payable' })
  assert.deepEqual(validatePaymentAmount(1, 0, 0), { ok: false, error: 'invoice_not_payable' })
  assert.deepEqual(validatePaymentAmount(1, 10_000_000, -1), { ok: false, error: 'invoice_not_payable' })
})

test('accepts only a Paystack verification matching the exact stored attempt', () => {
  const expected = { reference: 'KSC-REF', amountKobo: 4_000_000, currency: 'NGN', paymentId: 'payment-1', schoolId: 'school-1', invoiceId: 'invoice-1', studentId: 'student-1' }
  const verified = { reference: 'KSC-REF', status: 'success', amount: 4_000_000, currency: 'NGN', metadata: { payment_id: 'payment-1', school_id: 'school-1', invoice_id: 'invoice-1', student_id: 'student-1' } }
  assert.equal(paystackPaymentMatches(verified, expected), true)
  assert.equal(paystackPaymentMatches({ ...verified, reference: 'OTHER' }, expected), false)
  assert.equal(paystackPaymentMatches({ ...verified, amount: 4_000_001 }, expected), false)
  assert.equal(paystackPaymentMatches({ ...verified, currency: 'USD' }, expected), false)
  assert.equal(paystackPaymentMatches({ ...verified, status: 'pending' }, expected), false)
  assert.equal(paystackPaymentMatches({ ...verified, metadata: { ...verified.metadata, student_id: 'another-student' } }, expected), false)
})
