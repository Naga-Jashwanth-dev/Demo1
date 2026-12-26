import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_PORTFOLIO_COLOR,
  getPromptPortfolioColor,
  isValidPortfolioColor,
  resolvePortfolioThemeColor,
} from '../lib/portfolio-color.ts'

test('uses the color the user picked even when the prompt names another color', () => {
  assert.equal(resolvePortfolioThemeColor('Use a blue theme', '#22c55e', true), '#22c55e')
  assert.equal(resolvePortfolioThemeColor('Try Ocean', '#123abc', true), '#123abc')
})

test('uses a prompt color when the user has not picked one', () => {
  assert.equal(resolvePortfolioThemeColor('Make it forest green', DEFAULT_PORTFOLIO_COLOR, false), '#4d7554')
  assert.equal(resolvePortfolioThemeColor('Accent #FF8800 please', DEFAULT_PORTFOLIO_COLOR, false), '#ff8800')
  assert.equal(resolvePortfolioThemeColor('Something in plum', DEFAULT_PORTFOLIO_COLOR, false), '#8a5378')
})

test('keeps the default color when neither prompt nor picker sets one', () => {
  assert.equal(resolvePortfolioThemeColor('Showcase my projects', DEFAULT_PORTFOLIO_COLOR, false), DEFAULT_PORTFOLIO_COLOR)
  assert.equal(getPromptPortfolioColor('Showcase my projects'), null)
})

test('returns an invalid picked value so the caller can show validation', () => {
  assert.equal(resolvePortfolioThemeColor('Use blue', '#12', true), '#12')
  assert.equal(isValidPortfolioColor('#12'), false)
  assert.equal(isValidPortfolioColor('#12abEF'), true)
})
