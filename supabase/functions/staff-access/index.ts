import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const usernamePattern = /^[a-z][a-z0-9._-]{2,31}$/

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405)
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!url || !serviceKey || !anonKey || !token) return reply({ error: 'Authenticated staff access is required' }, 401)
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } })
  const { data: authData, error: authError } = await admin.auth.getUser(token)
  if (authError || !authData.user) return reply({ error: 'Invalid session' }, 401)
  let body: { action?: string; school_id?: string; staff_id?: string; username?: string; password?: string }
  try { body = await req.json() } catch { return reply({ error: 'Invalid request body' }, 400) }
  const { school_id: schoolId, staff_id: staffId, action } = body
  if (!schoolId || !['list', 'provision', 'reset', 'revoke'].includes(action ?? '') || (action !== 'list' && !staffId)) return reply({ error: 'School, staff member and action are required' }, 400)
  const { data: permitted, error: permissionError } = await caller.rpc('has_school_permission', { p_school_id: schoolId, p_permission_key: 'staff.manage' })
  if (permissionError || permitted !== true) return reply({ error: 'Staff management permission required' }, 403)
  if (action === 'list') {
    const { data: staffRows, error: listError } = await admin.from('staff').select('id,user_id,login_username').eq('school_id', schoolId).eq('is_teacher', true)
    if (listError) return reply({ error: 'Teacher access could not be loaded' }, 500)
    const userIds = (staffRows ?? []).map((item) => item.user_id).filter((id): id is string => Boolean(id))
    const { data: memberships, error: membershipError } = userIds.length ? await admin.from('school_memberships').select('user_id,status').eq('school_id', schoolId).in('user_id', userIds) : { data: [], error: null }
    if (membershipError) return reply({ error: 'Teacher memberships could not be loaded' }, 500)
    const byUser = new Map((memberships ?? []).map((item) => [item.user_id, item.status]))
    return reply({ records: (staffRows ?? []).map((item) => ({ staffId: item.id, username: item.login_username ?? '', status: byUser.get(item.user_id) === 'active' ? 'enabled' : 'revoked', updatedAt: new Date().toISOString() })) })
  }
  const { data: staff, error: staffError } = await admin.from('staff').select('id,school_id,full_name,is_teacher,user_id,login_username').eq('id', staffId).eq('school_id', schoolId).maybeSingle()
  if (staffError || !staff || !staff.is_teacher) return reply({ error: 'Teacher profile not found' }, 404)
  if (action === 'revoke') {
    if (!staff.user_id) return reply({ ok: true })
    const { error } = await admin.from('school_memberships').update({ status: 'suspended' }).eq('school_id', schoolId).eq('user_id', staff.user_id)
    return error ? reply({ error: 'Teacher access could not be revoked' }, 500) : reply({ ok: true })
  }
  const username = (body.username ?? staff.login_username ?? '').trim().toLowerCase()
  if (!usernamePattern.test(username)) return reply({ error: 'Username must be 3–32 characters, start with a letter, and use letters, numbers, dot, underscore or hyphen.' }, 400)
  const { data: duplicate } = await admin.from('staff').select('id').eq('school_id', schoolId).ilike('login_username', username).neq('id', staffId).maybeSingle()
  if (duplicate) return reply({ error: 'That username is already used at this school.' }, 409)
  if (!body.password || body.password.length < 10 || body.password.length > 128) return reply({ error: 'Set a temporary password with at least 10 characters.' }, 400)
  const email = `${username}.${schoolId.replaceAll('-', '')}@staff.kscore.invalid`
  let userId = staff.user_id as string | null
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({ email, password: body.password, email_confirm: true, user_metadata: { school_id: schoolId, staff_id: staffId, account_type: 'teacher' } })
    if (error || !data.user) return reply({ error: error?.message ?? 'Teacher account could not be created' }, 400)
    userId = data.user.id
  } else if (userId) {
    const { error } = await admin.auth.admin.updateUserById(userId, { email, email_confirm: true, password: body.password })
    if (error) return reply({ error: 'Teacher password could not be reset' }, 400)
  } else return reply({ error: 'Choose provision for a new account or reset for an existing account.' }, 409)
  const { data: teacherRole, error: roleError } = await admin.from('roles').select('id').eq('role_key', 'teacher').single()
  if (roleError || !teacherRole) return reply({ error: 'Teacher role is not configured' }, 500)
  const { error: membershipError } = await admin.from('school_memberships').upsert({ school_id: schoolId, user_id: userId, role_id: teacherRole.id, status: 'active' }, { onConflict: 'school_id,user_id' })
  if (membershipError) return reply({ error: 'Teacher account was created but school access could not be activated' }, 500)
  const { error: updateError } = await admin.from('staff').update({ user_id: userId, login_username: username }).eq('school_id', schoolId).eq('id', staffId)
  if (updateError) return reply({ error: 'Teacher account was created but profile linking failed' }, 500)
  return reply({ ok: true, username })
})
