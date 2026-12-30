import type { RoleKey } from './access'

export type DemoPaymentStatus = 'verified' | 'unverified' | 'refunded'
export type DemoPaymentMethod = 'Cash' | 'Bank transfer' | 'POS'
export type DemoInvoice = { id: string; studentId: string; studentName: string; registrationNumber: string; classLabel: string; feeLabel: string; amountDue: number; session: string; term: string }
export type DemoFeeSchedule = { id: string; feeLabel: string; startClass: string; endClass: string; pathway: string; amount: number; session: string; term: string }
export type DemoPayment = { id: string; invoiceId: string; studentId: string; studentName: string; registrationNumber: string; feeLabel: string; amount: number; method: DemoPaymentMethod; status: DemoPaymentStatus; reference: string; receiptNumber: string; receivedAt: string }
export type DemoScore = { studentId: string; studentName: string; registrationNumber: string; classLabel: string; score: number | null }
export type DemoResultStatus = 'draft' | 'submitted' | 'returned' | 'approved' | 'published'
export type DemoResultSubmission = { id: string; classLabel: string; subject: string; teacherName: string; status: DemoResultStatus; maxScore: number; scores: DemoScore[]; updatedAt: string; reviewerNote: string }
export type DemoAnnouncement = { id: string; title: string; body: string; audience: 'all' | 'class'; classLabel: string | null; status: 'draft' | 'published'; postedAt: string }
export type DemoResource = { id: string; title: string; category: string; classLabel: string | null; summary: string; body: string; createdAt: string }
export type DemoAssignment = { id: string; title: string; subject: string; classLabel: string; teacherName: string; dueDate: string; description: string; status: 'open' | 'closed'; submissions: Array<{ studentId: string; status: 'pending' | 'submitted'; submittedAt: string | null }> }
export type DemoAttendance = { date: string; classLabel: string; present: number; absent: number; total: number }

export type DemoSchoolOperations = {
  feeSchedules: DemoFeeSchedule[]
  invoices: DemoInvoice[]
  payments: DemoPayment[]
  results: DemoResultSubmission[]
  gradingBands: Array<{ grade: string; minimum: number; maximum: number }>
  announcements: DemoAnnouncement[]
  resources: DemoResource[]
  assignments: DemoAssignment[]
  attendance: DemoAttendance[]
}

const studentSeeds = [
  { id: 'demo-student-001', fullName: 'Amina Yusuf', registrationNumber: 'KS/26/001', classLabel: 'JSS2 · A' },
  { id: 'demo-student-002', fullName: 'Chinedu Okafor', registrationNumber: 'KS/26/002', classLabel: 'SS1 · B' },
  { id: 'demo-student-003', fullName: 'Zainab Ibrahim', registrationNumber: 'KS/26/003', classLabel: 'SS2 · A' },
  { id: 'demo-student-004', fullName: 'Tunde Adeyemi', registrationNumber: 'KS/26/004', classLabel: 'JSS2 · A' },
  { id: 'demo-student-005', fullName: 'Ngozi Eze', registrationNumber: 'KS/26/005', classLabel: 'SS1 · B' },
]

function seedSchoolOperations(): DemoSchoolOperations {
  const invoices: DemoInvoice[] = [
    { id: 'KS-INV-26001', studentId: studentSeeds[0].id, studentName: studentSeeds[0].fullName, registrationNumber: studentSeeds[0].registrationNumber, classLabel: studentSeeds[0].classLabel, feeLabel: 'First Term Tuition', amountDue: 85000, session: '2026/2027', term: 'First Term' },
    { id: 'KS-INV-26002', studentId: studentSeeds[1].id, studentName: studentSeeds[1].fullName, registrationNumber: studentSeeds[1].registrationNumber, classLabel: studentSeeds[1].classLabel, feeLabel: 'First Term Tuition', amountDue: 112000, session: '2026/2027', term: 'First Term' },
    { id: 'KS-INV-26003', studentId: studentSeeds[2].id, studentName: studentSeeds[2].fullName, registrationNumber: studentSeeds[2].registrationNumber, classLabel: studentSeeds[2].classLabel, feeLabel: 'First Term Tuition', amountDue: 112000, session: '2026/2027', term: 'First Term' },
    { id: 'KS-INV-26004', studentId: studentSeeds[3].id, studentName: studentSeeds[3].fullName, registrationNumber: studentSeeds[3].registrationNumber, classLabel: studentSeeds[3].classLabel, feeLabel: 'First Term Tuition', amountDue: 85000, session: '2026/2027', term: 'First Term' },
    { id: 'KS-INV-26005', studentId: studentSeeds[4].id, studentName: studentSeeds[4].fullName, registrationNumber: studentSeeds[4].registrationNumber, classLabel: studentSeeds[4].classLabel, feeLabel: 'First Term Tuition', amountDue: 112000, session: '2026/2027', term: 'First Term' },
  ]
  const payments: DemoPayment[] = [
    { id: 'demo-payment-001', invoiceId: invoices[0].id, studentId: studentSeeds[0].id, studentName: studentSeeds[0].fullName, registrationNumber: studentSeeds[0].registrationNumber, feeLabel: 'First Term Tuition', amount: 50000, method: 'Bank transfer', status: 'verified', reference: 'KS-DEMO-TRF-0401', receiptNumber: 'KS-RCPT-260401', receivedAt: '2026-11-15T09:20:00.000Z' },
    { id: 'demo-payment-002', invoiceId: invoices[1].id, studentId: studentSeeds[1].id, studentName: studentSeeds[1].fullName, registrationNumber: studentSeeds[1].registrationNumber, feeLabel: 'First Term Tuition', amount: 112000, method: 'POS', status: 'verified', reference: 'KS-DEMO-POS-0402', receiptNumber: 'KS-RCPT-260402', receivedAt: '2026-11-17T11:05:00.000Z' },
    { id: 'demo-payment-003', invoiceId: invoices[4].id, studentId: studentSeeds[4].id, studentName: studentSeeds[4].fullName, registrationNumber: studentSeeds[4].registrationNumber, feeLabel: 'First Term Tuition', amount: 40000, method: 'Bank transfer', status: 'unverified', reference: 'KS-DEMO-TRF-0403', receiptNumber: 'KS-PENDING-0403', receivedAt: '2026-12-12T13:45:00.000Z' },
    { id: 'demo-payment-004', invoiceId: invoices[0].id, studentId: studentSeeds[0].id, studentName: studentSeeds[0].fullName, registrationNumber: studentSeeds[0].registrationNumber, feeLabel: 'First Term Tuition', amount: 25000, method: 'Cash', status: 'verified', reference: 'KS-DEMO-CASH-0404', receiptNumber: 'KS-RCPT-260404', receivedAt: '2026-12-22T10:15:00.000Z' },
    { id: 'demo-payment-005', invoiceId: invoices[4].id, studentId: studentSeeds[4].id, studentName: studentSeeds[4].fullName, registrationNumber: studentSeeds[4].registrationNumber, feeLabel: 'First Term Tuition', amount: 12000, method: 'Bank transfer', status: 'verified', reference: 'KS-DEMO-TRF-0405', receiptNumber: 'KS-RCPT-260405', receivedAt: '2026-12-24T12:30:00.000Z' },
    { id: 'demo-payment-006', invoiceId: invoices[0].id, studentId: studentSeeds[0].id, studentName: studentSeeds[0].fullName, registrationNumber: studentSeeds[0].registrationNumber, feeLabel: 'First Term Tuition', amount: 18000, method: 'POS', status: 'verified', reference: 'KS-DEMO-POS-0406', receiptNumber: 'KS-RCPT-260406', receivedAt: '2026-12-25T08:45:00.000Z' },
  ]
  const scoreRows = (values: Array<number | null>) => studentSeeds.map((student, index) => ({ studentId: student.id, studentName: student.fullName, registrationNumber: student.registrationNumber, classLabel: student.classLabel, score: values[index] ?? null }))
  return {
    feeSchedules: [],
    invoices,
    payments,
    results: [
      { id: 'demo-result-english-jss2', classLabel: 'JSS2 · A', subject: 'English Language', teacherName: 'Mrs. Fatima Ahmed', status: 'submitted', maxScore: 100, scores: scoreRows([78, 65, 82, 71, 69]), updatedAt: '2026-12-12T10:30:00.000Z', reviewerNote: '' },
      { id: 'demo-result-biology-ss1', classLabel: 'SS1 · B', subject: 'Biology', teacherName: 'Mr. Chinedu Okoro', status: 'draft', maxScore: 100, scores: scoreRows([null, 74, null, null, 81]), updatedAt: '2026-12-16T08:15:00.000Z', reviewerNote: '' },
      { id: 'demo-result-mathematics-jss2', classLabel: 'JSS2 · A', subject: 'Mathematics', teacherName: 'Mr. Tunde Balogun', status: 'approved', maxScore: 100, scores: scoreRows([86, 70, 75, 89, 63]), updatedAt: '2026-12-14T14:10:00.000Z', reviewerNote: 'Reviewed in the local demo.' },
      { id: 'demo-result-civic-ss2', classLabel: 'SS2 · A', subject: 'Civic Education', teacherName: 'Mrs. Grace Eze', status: 'published', maxScore: 100, scores: scoreRows([73, 68, 91, 76, 80]), updatedAt: '2026-12-10T09:00:00.000Z', reviewerNote: '' },
    ],
    gradingBands: [],
    announcements: [
      { id: 'demo-announcement-001', title: 'First term assessment week', body: 'Assessment week begins on Monday, 14 December. Students should bring the required materials and arrive before assembly.', audience: 'all', classLabel: null, status: 'published', postedAt: '2026-12-08T09:00:00.000Z' },
      { id: 'demo-announcement-002', title: 'SS1 science practical', body: 'The SS1 practical session will take place in the science laboratory on Thursday. Please check the timetable with your class teacher.', audience: 'class', classLabel: 'SS1 · B', status: 'published', postedAt: '2026-12-11T13:20:00.000Z' },
      { id: 'demo-announcement-003', title: 'Inter-house sports planning', body: 'House captains should submit their event lists to the sports coordinator before the end of the week.', audience: 'all', classLabel: null, status: 'draft', postedAt: '2026-12-16T10:10:00.000Z' },
    ],
    resources: [
      { id: 'demo-resource-001', title: 'Algebra revision: linear equations', category: 'Mathematics', classLabel: 'JSS2 · A', summary: 'Original revision notes with examples and practice questions.', body: 'A linear equation has a variable raised to power one. Example: 3x + 4 = 19. Subtract 4 from both sides, then divide by 3 to get x = 5. Practice: solve 2x + 7 = 21 and 5y − 3 = 22.', createdAt: '2026-12-02T08:30:00.000Z' },
      { id: 'demo-resource-002', title: 'Photosynthesis: class summary', category: 'Biology', classLabel: 'SS1 · B', summary: 'A short, original summary of the process and key terms.', body: 'Green plants use light energy, water and carbon dioxide to make glucose and oxygen. Chlorophyll absorbs light in the leaf. The process supports food chains and releases oxygen into the atmosphere.', createdAt: '2026-12-04T12:00:00.000Z' },
      { id: 'demo-resource-003', title: 'Civic responsibilities study guide', category: 'Civic Education', classLabel: null, summary: 'Original prompts for revising citizenship and civic duties.', body: 'Citizenship includes rights and responsibilities. Examples of civic duties include obeying the law, respecting the rights of others, protecting public property and participating constructively in community life.', createdAt: '2026-12-06T15:45:00.000Z' },
    ],
    assignments: [
      { id: 'demo-assignment-001', title: 'Linear equations practice', subject: 'Mathematics', classLabel: 'JSS2 · A', teacherName: 'Mr. Tunde Balogun', dueDate: '2026-12-20', description: 'Complete questions 1–8 from the revision sheet and show each step.', status: 'open', submissions: studentSeeds.slice(0, 2).map((student, index) => ({ studentId: student.id, status: index === 0 ? 'submitted' : 'pending', submittedAt: index === 0 ? '2026-12-18T10:00:00.000Z' : null })) },
      { id: 'demo-assignment-002', title: 'Photosynthesis diagram', subject: 'Biology', classLabel: 'SS1 · B', teacherName: 'Mr. Chinedu Okoro', dueDate: '2026-12-22', description: 'Draw and label a leaf cross-section, then explain where light is absorbed.', status: 'open', submissions: studentSeeds.slice(1, 5).map((student, index) => ({ studentId: student.id, status: index < 2 ? 'submitted' : 'pending', submittedAt: index < 2 ? '2026-12-17T11:00:00.000Z' : null })) },
    ],
    attendance: [
      { date: '2026-12-14', classLabel: 'JSS2 · A', present: 27, absent: 3, total: 30 },
      { date: '2026-12-14', classLabel: 'SS1 · B', present: 24, absent: 2, total: 26 },
      { date: '2026-12-15', classLabel: 'JSS2 · A', present: 28, absent: 2, total: 30 },
      { date: '2026-12-15', classLabel: 'SS1 · B', present: 23, absent: 3, total: 26 },
      { date: '2026-12-16', classLabel: 'JSS2 · A', present: 29, absent: 1, total: 30 },
    ],
  }
}

export function loadDemoSchoolOperations(schoolId: string): DemoSchoolOperations {
  const normalize = (data: DemoSchoolOperations): DemoSchoolOperations => ({ ...data, results: data.results.map((result) => ({ ...result, scores: result.scores.filter((score) => score.classLabel === result.classLabel) })) })
  const empty: DemoSchoolOperations = { feeSchedules: [], invoices: [], payments: [], results: [], gradingBands: [], announcements: [], resources: [], assignments: [], attendance: [] }
  if (typeof window === 'undefined') return normalize(schoolId === 'demo-school' ? seedSchoolOperations() : empty)
  const key = `ks.demo.operations.${schoolId}.v1`
  try {
    const stored = window.localStorage.getItem(key)
    if (stored) {
      const saved = JSON.parse(stored) as DemoSchoolOperations
      const supplemental = seedSchoolOperations().payments.filter((payment) => ['demo-payment-004','demo-payment-005','demo-payment-006'].includes(payment.id) && !saved.payments.some((item) => item.id === payment.id))
      return normalize({ ...saved, feeSchedules: saved.feeSchedules ?? [], payments: [...saved.payments, ...supplemental] })
    }
  } catch { /* Keep a readable seeded demo if old local data is malformed. */ }
  const seeded = normalize(schoolId === 'demo-school' ? seedSchoolOperations() : empty)
  window.localStorage.setItem(key, JSON.stringify(seeded))
  return seeded
}

export function saveDemoSchoolOperations(schoolId: string, data: DemoSchoolOperations) {
  if (typeof window !== 'undefined') window.localStorage.setItem(`ks.demo.operations.${schoolId}.v1`, JSON.stringify(data))
}

export function calculateOutstandingFeeBalance(operations: Pick<DemoSchoolOperations, 'invoices' | 'payments'>): number {
  return operations.invoices.reduce((total, invoice) => {
    const verifiedPaid = operations.payments.filter((payment) => payment.invoiceId === invoice.id && payment.status === 'verified').reduce((sum, payment) => sum + payment.amount, 0)
    return total + Math.max(0, invoice.amountDue - verifiedPaid)
  }, 0)
}

export type DemoPlatformSchool = { id: string; name: string; slug: string; domain: string; status: 'trial' | 'active' | 'renewal_required' | 'suspended'; plan: string; trialEndsAt: string | null; activatedAt: string | null; expiresAt: string | null; studentCount: number; createdAt: string; ownerName?: string; contactEmail?: string; phone?: string }
export type DemoPlatformPayment = { id: string; schoolName: string; reference: string; amount: number; status: 'verified' | 'pending'; receivedAt: string }
export type DemoPlatformAudit = { id: string; action: string; schoolName: string; actor: string; at: string }
export type DemoPlatformState = { schools: DemoPlatformSchool[]; payments: DemoPlatformPayment[]; audit: DemoPlatformAudit[] }

function seedPlatform(): DemoPlatformState {
  const schools: DemoPlatformSchool[] = [
    { id: 'demo-platform-001', name: 'KS Demonstration School', slug: 'ks-demonstration', domain: 'ks-demo.school.example.ng', status: 'active', plan: 'Standard', trialEndsAt: null, activatedAt: '2026-01-10', expiresAt: '2027-01-09', studentCount: 420, createdAt: '2026-01-08' },
    { id: 'demo-platform-002', name: 'Arewa Scholars Academy', slug: 'arewa-scholars', domain: 'arewa.school.example.ng', status: 'trial', plan: 'Trial', trialEndsAt: '2027-01-15', activatedAt: null, expiresAt: null, studentCount: 186, createdAt: '2026-11-20' },
    { id: 'demo-platform-003', name: 'Unity Gate College', slug: 'unity-gate', domain: 'unitygate.school.example.ng', status: 'renewal_required', plan: 'Basic', trialEndsAt: null, activatedAt: '2025-12-01', expiresAt: '2026-12-20', studentCount: 312, createdAt: '2025-11-26' },
    { id: 'demo-platform-004', name: 'Greenfield Community School', slug: 'greenfield-community', domain: 'greenfield.school.example.ng', status: 'suspended', plan: 'Standard', trialEndsAt: null, activatedAt: '2026-03-04', expiresAt: '2027-03-03', studentCount: 274, createdAt: '2026-02-24' },
  ]
  return {
    schools,
    payments: [
      { id: 'demo-platform-payment-1', schoolName: 'KS Demonstration School', reference: 'KS-SUB-DEMO-1201', amount: 185000, status: 'verified', receivedAt: '2026-12-01T11:10:00.000Z' },
      { id: 'demo-platform-payment-2', schoolName: 'Unity Gate College', reference: 'KS-SUB-DEMO-1202', amount: 95000, status: 'pending', receivedAt: '2026-12-12T15:30:00.000Z' },
    ],
    audit: [
      { id: 'demo-audit-1', action: 'School activated', schoolName: 'KS Demonstration School', actor: 'Platform Admin', at: '2026-01-10T09:30:00.000Z' },
      { id: 'demo-audit-2', action: 'Trial started', schoolName: 'Arewa Scholars Academy', actor: 'Platform Admin', at: '2026-11-20T12:00:00.000Z' },
      { id: 'demo-audit-3', action: 'Access suspended', schoolName: 'Greenfield Community School', actor: 'Platform Admin', at: '2026-12-13T08:15:00.000Z' },
    ],
  }
}

export function loadDemoPlatformState(): DemoPlatformState {
  if (typeof window === 'undefined') return seedPlatform()
  const key = 'ks.demo.platform-operations.v1'
  try { const stored = window.localStorage.getItem(key); if (stored) return JSON.parse(stored) as DemoPlatformState }
  catch { /* Restore the display seed without clearing other local data. */ }
  const seeded = seedPlatform()
  window.localStorage.setItem(key, JSON.stringify(seeded))
  return seeded
}

export function saveDemoPlatformState(state: DemoPlatformState) {
  if (typeof window !== 'undefined') window.localStorage.setItem('ks.demo.platform-operations.v1', JSON.stringify(state))
}

export function demoRoleCan(role: RoleKey, permission: string): boolean {
  if (role === 'platform_super_admin') return permission.startsWith('platform.')
  const fullSchoolRoles: RoleKey[] = ['school_proprietor', 'management', 'principal']
  if (fullSchoolRoles.includes(role)) return permission.startsWith('school.') || permission.startsWith('students.') || permission.startsWith('staff.') || permission.startsWith('academics.') || permission.startsWith('assignments.') || (permission.startsWith('results.') && permission !== 'results.enter_assigned') || permission.startsWith('finance.') || permission.startsWith('announcements.') || permission.startsWith('resources.') || permission.startsWith('reports.')
  const grants: Partial<Record<RoleKey, string[]>> = {
    principal: ['school.dashboard.read','school.roles.manage','school.settings.manage','students.read','students.manage','staff.read','staff.manage','academics.read','academics.manage','assignments.read_assigned','assignments.manage_assigned','results.read_published','results.review','results.approve','results.publish','finance.read','announcements.read','announcements.manage','resources.read','resources.manage','reports.read'],
    vice_principal: ['school.dashboard.read','students.read','students.manage','staff.read','academics.read','academics.manage','assignments.read_assigned','assignments.manage_assigned','results.read_published','results.review','announcements.read','announcements.manage','resources.read','resources.manage','reports.read'],
    bursar_accountant: ['school.dashboard.read','students.read','finance.read','finance.manage','reports.read'],
    teacher: ['school.dashboard.read','students.read_assigned','assignments.read_assigned','assignments.manage_assigned','results.read_published','results.enter_assigned','announcements.read','resources.read'],
    administrative_staff: ['school.dashboard.read','students.read','staff.read','academics.read','announcements.read','resources.read'],
    student: ['results.read_published','announcements.read','resources.read','assignments.read_assigned','student.profile.read_self'],
  }
  return grants[role]?.includes(permission) ?? false
}

export const studentDemoNames = studentSeeds
