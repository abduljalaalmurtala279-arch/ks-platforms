export type PaymentAmountError = 'invalid_amount' | 'invoice_not_payable' | 'amount_exceeds_balance'

export type PaymentAmountValidation =
  | { ok: true; amountKobo: number; outstandingKobo: number }
  | { ok: false; error: PaymentAmountError }

/** Validate a payer-selected amount in integer kobo against the current invoice balance. */
export function validatePaymentAmount(
  requestedKobo: unknown,
  amountDueKobo: unknown,
  amountPaidKobo: unknown,
): PaymentAmountValidation {
  if (!Number.isSafeInteger(requestedKobo) || !Number.isSafeInteger(amountDueKobo) || !Number.isSafeInteger(amountPaidKobo)) {
    return { ok: false, error: 'invalid_amount' }
  }

  const requested = requestedKobo as number
  const due = amountDueKobo as number
  const paid = amountPaidKobo as number
  if (requested <= 0) return { ok: false, error: 'invalid_amount' }
  if (due <= 0 || paid < 0 || paid >= due) return { ok: false, error: 'invoice_not_payable' }

  const outstandingKobo = due - paid
  if (requested > outstandingKobo) return { ok: false, error: 'amount_exceeds_balance' }
  return { ok: true, amountKobo: requested, outstandingKobo }
}

export type PaystackPaymentCheck = {
  reference: string
  status: string
  amount: number
  currency: string
  metadata?: Record<string, unknown> | null
}

export type ExpectedPayment = {
  reference: string
  amountKobo: number
  currency: string
  paymentId: string
  schoolId: string
  invoiceId: string
  studentId: string
}

/** Compare Paystack's server-verified response with the immutable local attempt. */
export function paystackPaymentIdentityMatches(data: PaystackPaymentCheck | null | undefined, expected: ExpectedPayment): boolean {
  return Boolean(data
    && data.reference === expected.reference
    && Number(data.amount) === expected.amountKobo
    && data.currency === expected.currency
    && data.metadata?.payment_id === expected.paymentId
    && data.metadata?.school_id === expected.schoolId
    && data.metadata?.invoice_id === expected.invoiceId
    && data.metadata?.student_id === expected.studentId)
}

export function paystackPaymentMatches(data: PaystackPaymentCheck | null | undefined, expected: ExpectedPayment): boolean {
  return data?.status === 'success' && paystackPaymentIdentityMatches(data, expected)
}
