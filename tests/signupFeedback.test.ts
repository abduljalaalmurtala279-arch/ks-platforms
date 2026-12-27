import test from 'node:test'
import assert from 'node:assert/strict'
import { classifySignupResponse } from '../src/lib/signupFeedback.ts'

test('classifies a confirmed send only when Supabase returns its send timestamp', () => {
  assert.equal(classifySignupResponse({ identities: [{ provider: 'email' }], confirmation_sent_at: '2026-12-27T07:00:00Z' }), 'confirmation_sent')
})

test('recognizes Supabase’s obfuscated existing-account signup response', () => {
  assert.equal(classifySignupResponse({ identities: [], confirmation_sent_at: null }), 'existing_account')
})

test('does not claim a confirmation was sent when Supabase gives no send timestamp', () => {
  assert.equal(classifySignupResponse({ identities: [{ provider: 'email' }] }), 'not_confirmed')
  assert.equal(classifySignupResponse(null), 'not_confirmed')
})
