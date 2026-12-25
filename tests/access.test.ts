import assert from 'node:assert/strict'
import test from 'node:test'
import { canOpenSchoolWorkspace, hasPermission, type PermissionGrant } from '../src/lib/access.ts'

test('school permissions fail closed without an explicit grant', () => {
  assert.equal(hasPermission('management', 'students.manage', []), false)
})

test('school roles only receive the configured permission grant', () => {
  const grants: PermissionGrant[] = [{ role: 'teacher', permission: 'results.enter_assigned', allowed: true }]
  assert.equal(hasPermission('teacher', 'results.enter_assigned', grants), true)
  assert.equal(hasPermission('teacher', 'finance.read', grants), false)
})

test('platform super admin has no implicit school workspace access', () => {
  assert.equal(canOpenSchoolWorkspace('platform_super_admin'), false)
  assert.equal(hasPermission('platform_super_admin', 'students.read', []), false)
  assert.equal(hasPermission('platform_super_admin', 'platform.schools.manage', []), true)
})
