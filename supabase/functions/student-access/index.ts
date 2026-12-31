import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
type StudentRow = { id: string; school_id: string; user_id: string | null; full_name: string; registration_number: string; status: string }

function normalizeRegistration(value: string) { return value.trim().normalize('NFKC').toUpperCase() }
async function loginEmail(registrationNumber: string, schoolId: string) {
  const bytes = new TextEncoder().encode(normalizeRegistration(registrationNumber))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const short = [...digest.slice(0, 12)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `s.${short}.${schoolId.replaceAll('-', '')}@student.kscore.invalid`
}
async function studentPin(secret: string, schoolId: string, studentId: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`student-access:v1:${schoolId}:${studentId}`)))
  const value = new DataView(signature.buffer, signature.byteOffset, signature.byteLength).getUint32(0, false)
  return String(value % 100_000_000).padStart(8, '0')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405)
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  // Prefer a dedicated, stable HMAC secret. The service key is already a
  // server-only high-entropy secret and keeps first-time setup working when
  // no dedicated code secret has been configured yet.
  const pinSecret = Deno.env.get('STUDENT_PIN_HMAC_SECRET') || serviceKey
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!url || !serviceKey || !anonKey || !token) return reply({ error: 'Authenticated school access is required' }, 401)
  if (!pinSecret || pinSecret.length < 32) return reply({ error: 'Student access code service is not configured' }, 503)
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } })
  const { data: authData, error: authError } = await admin.auth.getUser(token)
  if (authError || !authData.user) return reply({ error: 'Invalid session' }, 401)
  let body: { action?: string; school_id?: string; class_arm_id?: string; student_id?: string; student_ids?: string[] }
  try { body = await req.json() } catch { return reply({ error: 'Invalid request body' }, 400) }
  const schoolId = body.school_id
  if (!schoolId || body.action !== 'codes' || (!body.class_arm_id && !body.student_id && !body.student_ids?.length)) return reply({ error: 'Choose a school and class or student.' }, 400)
  if (body.student_ids && (body.student_ids.length > 500 || body.student_ids.some((id) => typeof id !== 'string'))) return reply({ error: 'Select no more than 500 students at once.' }, 400)
  const { data: permitted, error: permissionError } = await caller.rpc('has_school_permission', { p_school_id: schoolId, p_permission_key: 'students.manage' })
  if (permissionError || permitted !== true) return reply({ error: 'Student management permission required' }, 403)
  let query = admin.from('students').select('id,school_id,user_id,full_name,registration_number,status').eq('school_id', schoolId).eq('status', 'active').order('registration_number')
  if (body.class_arm_id) query = query.eq('class_arm_id', body.class_arm_id)
  if (body.student_id) query = query.eq('id', body.student_id)
  if (body.student_ids?.length) query = query.in('id', body.student_ids)
  const { data: students, error: studentsError } = await query.limit(500)
  if (studentsError) return reply({ error: 'Student records could not be loaded.' }, 500)
  if (!students?.length) return reply({ error: 'No active students were found for this selection.' }, 404)
  if (students.length === 500) return reply({ error: 'This class is too large for one sheet. Select a single class arm.' }, 413)
  const { data: studentRole, error: roleError } = await admin.from('roles').select('id').eq('role_key', 'student').single()
  if (roleError || !studentRole) return reply({ error: 'Student access role is not configured.' }, 500)
  const records: Array<{ studentId: string; fullName: string; registrationNumber: string; accessCode: string }> = []
  for (const student of students as StudentRow[]) {
    const email = await loginEmail(student.registration_number, schoolId)
    const pin = await studentPin(pinSecret, schoolId, student.id)
    let userId = student.user_id
    if (userId) {
      const { error } = await admin.auth.admin.updateUserById(userId, { email, email_confirm: true, password: pin, user_metadata: { school_id: schoolId, student_id: student.id, account_type: 'student' } })
      if (error) return reply({ error: `Access code could not be prepared for ${student.registration_number}.` }, 500)
    } else {
      const { data, error } = await admin.auth.admin.createUser({ email, password: pin, email_confirm: true, user_metadata: { school_id: schoolId, student_id: student.id, account_type: 'student' } })
      if (data.user) userId = data.user.id
      else if (error) {
        // Recover an account created by an interrupted prior request. The derived
        // email is unique per school and registration number.
        let page = 1
        while (!userId && page <= 100) {
          const { data: users, error: listError } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
          if (listError) return reply({ error: `Student account could not be recovered for ${student.registration_number}.` }, 500)
          userId = users.users.find((user) => user.email?.toLowerCase() === email.toLowerCase())?.id ?? null
          if (users.users.length < 1000) break
          page += 1
        }
        if (userId) {
          const { error: updateError } = await admin.auth.admin.updateUserById(userId, { email_confirm: true, password: pin, user_metadata: { school_id: schoolId, student_id: student.id, account_type: 'student' } })
          if (updateError) return reply({ error: `Access code could not be prepared for ${student.registration_number}.` }, 500)
        }
      }
    }
    if (!userId) return reply({ error: `Student account could not be connected for ${student.registration_number}.` }, 500)
    const { error: membershipError } = await admin.from('school_memberships').upsert({ school_id: schoolId, user_id: userId, role_id: studentRole.id, status: 'active' }, { onConflict: 'school_id,user_id' })
    if (membershipError) return reply({ error: `School access could not be activated for ${student.registration_number}.` }, 500)
    const { error: linkError } = await admin.from('students').update({ user_id: userId }).eq('school_id', schoolId).eq('id', student.id)
    if (linkError) return reply({ error: `Student profile could not be linked for ${student.registration_number}.` }, 500)
    records.push({ studentId: student.id, fullName: student.full_name, registrationNumber: student.registration_number, accessCode: pin })
  }
  return reply({ schoolId, records, codeDigits: 8 })
})

