import test from 'node:test'
import assert from 'node:assert/strict'
import { findSchoolForHost, normalizeHostname } from '../src/lib/tenant.ts'

test('normalizes scheme, port, casing, and trailing dot', () => {
  assert.equal(normalizeHostname('HTTPS://North.Example.ng:443/path'), 'north.example.ng')
  assert.equal(normalizeHostname('north.example.ng.'), 'north.example.ng')
})

test('resolves a tenant only from an exact domain record', () => {
  const schools = [{ schoolId: 'school-a', hostname: 'north.example.ng', schoolName: 'North School' }]
  assert.equal(findSchoolForHost('NORTH.EXAMPLE.NG:443', schools)?.schoolId, 'school-a')
  assert.equal(findSchoolForHost('other.example.ng', schools), null)
  assert.equal(findSchoolForHost('sub.north.example.ng', schools), null)
})

test('rejects malformed hosts', () => {
  assert.equal(normalizeHostname(''), null)
  assert.equal(normalizeHostname('https://..'), null)
})
