import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateOutstandingFeeBalance, demoRoleCan, loadDemoPlatformState, loadDemoSchoolOperations, studentDemoNames } from '../src/lib/demoOperations.ts'

test('school demonstration seed contains Nigerian school records across operations', () => {
  const data = loadDemoSchoolOperations('demo-school')
  assert.equal(studentDemoNames.length, 5)
  assert.ok(studentDemoNames.some((student) => student.fullName === 'Amina Yusuf'))
  assert.ok(studentDemoNames.some((student) => student.fullName === 'Chinedu Okafor'))
  assert.equal(data.invoices.length, 5)
  assert.ok(data.payments.some((payment) => payment.status === 'verified'))
  assert.ok(data.payments.some((payment) => payment.status === 'unverified'))
  assert.ok(data.attendance.length > 0)
  assert.ok(data.announcements.some((announcement) => announcement.status === 'published'))
  assert.ok(data.resources.length > 0)
  assert.ok(data.results.some((result) => result.status === 'published'))
})

test('demo result master-list rows belong to their class arm', () => {
  const data = loadDemoSchoolOperations('demo-school')
  for (const result of data.results) {
    const matching = result.scores.filter((score) => score.classLabel === result.classLabel)
    const studentsInClass = studentDemoNames.filter((student) => student.classLabel === result.classLabel)
    assert.equal(matching.length, studentsInClass.length)
  }
})

test('outstanding fees are balanced per invoice so one student credit cannot offset another student', () => {
  assert.equal(calculateOutstandingFeeBalance(loadDemoSchoolOperations('demo-school')), 297000)
})

test('new demo tenants do not inherit KS demonstration finance or results', () => {
  const data = loadDemoSchoolOperations('demo-school-designs-academy')
  assert.deepEqual(data.invoices, [])
  assert.deepEqual(data.payments, [])
  assert.deepEqual(data.results, [])
  assert.deepEqual(data.announcements, [])
  assert.deepEqual(data.assignments, [])
})

test('demo role permissions keep finance and platform controls separated', () => {
  assert.equal(demoRoleCan('teacher', 'results.enter_assigned'), true)
  assert.equal(demoRoleCan('teacher', 'finance.manage'), false)
  assert.equal(demoRoleCan('bursar_accountant', 'finance.manage'), true)
  assert.equal(demoRoleCan('school_proprietor', 'results.publish'), true)
  assert.equal(demoRoleCan('platform_super_admin', 'platform.subscriptions.manage'), true)
  assert.equal(demoRoleCan('platform_super_admin', 'students.read'), false)
})

test('platform seed models trial, renewal, active, and suspended tenants without deletion', () => {
  const data = loadDemoPlatformState()
  assert.deepEqual(new Set(data.schools.map((school) => school.status)), new Set(['active', 'trial', 'renewal_required', 'suspended']))
  assert.equal(data.schools.length, 4)
  assert.ok(data.schools.every((school) => school.id.startsWith('demo-platform-')))
})
