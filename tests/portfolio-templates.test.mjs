import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildPortfolioTemplateOfferings,
  defaultPortfolioTemplateSlug,
  getPlanRequirementLabel,
  getPortfolioTemplateDefinition,
  isPortfolioTemplateSlug,
  normalizeTemplatePlanCodes,
  resolvePortfolioTemplateSlug,
} from '../lib/portfolio-templates.ts'

test('resolves unknown template values to the editorial template', () => {
  assert.equal(defaultPortfolioTemplateSlug, 'editorial')
  assert.equal(resolvePortfolioTemplateSlug(undefined), 'editorial')
  assert.equal(resolvePortfolioTemplateSlug('missing-template'), 'editorial')
  assert.equal(resolvePortfolioTemplateSlug('neural-core'), 'neural-core')
  assert.equal(isPortfolioTemplateSlug('neural-core'), true)
  assert.equal(isPortfolioTemplateSlug('Neural Core'), false)
  assert.equal(getPortfolioTemplateDefinition('neural-core').name, 'Neural Core')
})

test('locks the Neural Core template for non-Pro plans and unlocks it for Pro, Premium, and admins', () => {
  const free = buildPortfolioTemplateOfferings({}, { planCode: 'FREE', isAdmin: false })
  assert.deepEqual(free.map((template) => [template.slug, template.available]), [
    ['neural-core', false],
    ['editorial', true],
  ])

  const go = buildPortfolioTemplateOfferings({}, { planCode: 'GO', isAdmin: false })
  assert.equal(go.find((template) => template.slug === 'neural-core')?.available, false)

  const pro = buildPortfolioTemplateOfferings({}, { planCode: 'PRO', isAdmin: false })
  assert.equal(pro.find((template) => template.slug === 'neural-core')?.available, true)
  assert.equal(pro.find((template) => template.slug === 'editorial')?.available, true)

  const premium = buildPortfolioTemplateOfferings({}, { planCode: 'PREMIUM', isAdmin: false })
  assert.equal(premium.find((template) => template.slug === 'neural-core')?.available, true)

  const admin = buildPortfolioTemplateOfferings({}, { planCode: 'FREE', isAdmin: true })
  assert.equal(admin.every((template) => template.available), true)
})

test('respects admin template settings for availability and plans', () => {
  const hidden = buildPortfolioTemplateOfferings(
    { 'neural-core': { enabledForNewPortfolios: false, availablePlans: ['PRO', 'PREMIUM'] } },
    { planCode: 'PRO', isAdmin: false },
  )
  assert.equal(hidden.find((template) => template.slug === 'neural-core')?.enabled, false)
  assert.equal(hidden.find((template) => template.slug === 'neural-core')?.available, false)

  const customPlans = buildPortfolioTemplateOfferings(
    { 'neural-core': { enabledForNewPortfolios: true, availablePlans: ['GO', 'invalid', 'GO'] } },
    { planCode: 'GO', isAdmin: false },
  )
  const neuralCore = customPlans.find((template) => template.slug === 'neural-core')
  assert.deepEqual(neuralCore?.availablePlans, ['GO'])
  assert.equal(neuralCore?.available, true)

  assert.deepEqual(normalizeTemplatePlanCodes(['PREMIUM', 'bogus', 'FREE', 'PREMIUM']), ['FREE', 'PREMIUM'])
})

test('formats the plan requirement message for locked templates', () => {
  assert.equal(getPlanRequirementLabel({ availablePlans: ['PRO'] }), 'the PRO plan')
  assert.equal(getPlanRequirementLabel({ availablePlans: ['PRO', 'PREMIUM'] }), 'the PRO and PREMIUM plans')
  assert.equal(getPlanRequirementLabel({ availablePlans: [] }), 'a higher membership plan')
})
