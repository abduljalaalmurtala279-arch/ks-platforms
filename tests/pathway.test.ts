import assert from 'node:assert/strict'
import test from 'node:test'
import { isSeniorSecondaryClass, validatePathwayChange } from '../src/lib/pathway.ts'

test('only senior secondary classes can use Science or Arts pathways', () => {
  assert.equal(isSeniorSecondaryClass('SS1'), true)
  assert.equal(isSeniorSecondaryClass('JSS3'), false)
  assert.equal(validatePathwayChange('JSS3', 'science', 'Student choice'), 'Science and Arts pathways are available only in senior secondary classes.')
  assert.equal(validatePathwayChange('SS2', 'arts', 'Student choice recorded'), null)
})

test('pathway changes require a supported pathway and a recorded reason', () => {
  assert.equal(validatePathwayChange('SS1', 'general', 'Changed pathway'), 'Choose Science, Arts or Commerce.')
  assert.equal(validatePathwayChange('SS1', 'commerce', 'Changed pathway'), null)
  assert.equal(validatePathwayChange('SS1', 'science', '   '), 'Enter a reason with at least 8 characters.')
})
