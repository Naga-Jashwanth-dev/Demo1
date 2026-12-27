import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_PORTFOLIO_COLOR,
  isValidPortfolioColor,
  resolvePortfolioThemeColor,
} from '../lib/portfolio-color.ts'
import { getPortfolioTemplateDefaultColor } from '../lib/portfolio-templates.ts'

test('uses the color the user picked', () => {
  assert.equal(resolvePortfolioThemeColor('#22c55e', true, DEFAULT_PORTFOLIO_COLOR), '#22c55e')
  assert.equal(resolvePortfolioThemeColor('#123ABC', true, '#7b6cff'), '#123abc')
})

test('falls back to the selected template default color when the user has not picked one', () => {
  assert.equal(resolvePortfolioThemeColor('#22c55e', false, '#7b6cff'), '#7b6cff')
  assert.equal(resolvePortfolioThemeColor('', false, DEFAULT_PORTFOLIO_COLOR), DEFAULT_PORTFOLIO_COLOR)
})

test('each template declares its own default accent color', () => {
  assert.equal(getPortfolioTemplateDefaultColor('editorial'), '#b85e42')
  assert.equal(getPortfolioTemplateDefaultColor('modern'), '#b85e42')
  assert.equal(getPortfolioTemplateDefaultColor('neural-core'), '#7b6cff')
  assert.equal(getPortfolioTemplateDefaultColor('unknown'), '#b85e42')
})

test('returns an invalid picked value so the caller can show validation', () => {
  assert.equal(resolvePortfolioThemeColor('#12', true, DEFAULT_PORTFOLIO_COLOR), '#12')
  assert.equal(isValidPortfolioColor('#12'), false)
  assert.equal(isValidPortfolioColor('#12abEF'), true)
})
