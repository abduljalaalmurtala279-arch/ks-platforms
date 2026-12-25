import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultThemeSettings, isAppearanceMode, isPaletteId, palettes, semanticColors } from '../src/lib/theme.ts'

test('KS initial palette is option C while alternatives remain selectable', () => {
  assert.equal(defaultThemeSettings.palette, 'navy-gold')
  assert.deepEqual(Object.keys(palettes), ['graphite-cobalt', 'charcoal-teal', 'navy-gold'])
  assert.equal(palettes['navy-gold'].tokens.primary, '#12355B')
  assert.equal(palettes['navy-gold'].tokens.accent, '#E0A526')
})

test('palette and appearance values are allow-listed', () => {
  assert.equal(isPaletteId('charcoal-teal'), true)
  assert.equal(isPaletteId('#fff'), false)
  assert.equal(isAppearanceMode('system'), true)
  assert.equal(isAppearanceMode('auto'), false)
})

test('finance states use distinguishable semantic colors', () => {
  const finance = semanticColors.finance
  assert.equal(new Set(Object.values(finance)).size, 5)
})
