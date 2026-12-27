export type SignupResponseUser = {
  identities?: readonly unknown[] | null
  confirmation_sent_at?: string | null
} | null

export type SignupResponseState = 'confirmation_sent' | 'existing_account' | 'not_confirmed'

export function classifySignupResponse(user: SignupResponseUser): SignupResponseState {
  if (user?.identities && user.identities.length === 0) return 'existing_account'
  if (user?.confirmation_sent_at) return 'confirmation_sent'
  return 'not_confirmed'
}
