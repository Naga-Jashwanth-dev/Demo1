import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildResumeTemplateOfferings,
  defaultResumeTemplateId,
  getResumeTemplateDefinition,
  getResumeTemplatePlanLabel,
  getResumeTemplateUnavailableMessage,
  isResumeTemplateAvailableForPlan,
  isResumeTemplateId,
  resumeTemplateIds,
  resolveResumeTemplateId,
} from '../lib/resume-templates.ts'
import { resumeBulletLines, resumeContactItems, resumeSkillList } from '../lib/resume-format.ts'
import { emptyResumeContent } from '../lib/resume-builder.ts'

test('registers every resume template including the Business Consultant and ATS layouts', () => {
  assert.deepEqual([...resumeTemplateIds], ['classic', 'modern', 'fresher', 'consultant', 'ats'])
  assert.equal(defaultResumeTemplateId, 'modern')
  assert.equal(isResumeTemplateId('consultant'), true)
  assert.equal(isResumeTemplateId('ats'), true)
  assert.equal(isResumeTemplateId('Business Consultant'), false)
  assert.equal(resolveResumeTemplateId('missing-template'), 'modern')
  assert.equal(resolveResumeTemplateId(undefined), 'modern')
  assert.equal(getResumeTemplateDefinition('consultant').name, 'Business Consultant')
  assert.equal(getResumeTemplateDefinition('ats').name, 'ATS Professional')
})

test('offers the new templates to Free, Go, Pro and Premium members', () => {
  for (const planCode of ['FREE', 'GO', 'PRO', 'PREMIUM']) {
    const offerings = buildResumeTemplateOfferings({ planCode, isAdmin: false })
    assert.deepEqual(offerings.map((template) => template.id), ['classic', 'modern', 'fresher', 'consultant', 'ats'])
    assert.equal(offerings.every((template) => template.available), true, `${planCode} should unlock every template`)
  }
})

test('unlocks every template for admins even without a plan code', () => {
  const offerings = buildResumeTemplateOfferings({ planCode: null, isAdmin: true })
  assert.equal(offerings.every((template) => template.available), true)
  assert.equal(isResumeTemplateAvailableForPlan(getResumeTemplateDefinition('consultant'), { planCode: null, isAdmin: true }), true)
  assert.equal(isResumeTemplateAvailableForPlan(getResumeTemplateDefinition('consultant'), { planCode: null, isAdmin: false }), false)
})

test('builds plan requirement copy for restricted templates', () => {
  assert.equal(getResumeTemplatePlanLabel({ availablePlans: ['FREE', 'GO', 'PRO', 'PREMIUM'] }), 'the FREE, GO, PRO and PREMIUM plans')
  assert.equal(getResumeTemplatePlanLabel({ availablePlans: ['PRO'] }), 'the PRO plan')
  assert.equal(getResumeTemplatePlanLabel({ availablePlans: [] }), 'a higher membership plan')
  const message = getResumeTemplateUnavailableMessage({ ...getResumeTemplateDefinition('consultant'), availablePlans: ['PRO', 'PREMIUM'] })
  assert.match(message, /Business Consultant template is available on the PRO and PREMIUM plans/)
})

test('formats resume content for the sidebar and ATS layouts', () => {
  const content = {
    ...emptyResumeContent,
    email: 'dani@example.com',
    phone: '+1 555 0100',
    location: 'Austin, TX',
    linkedin: '',
    github: '',
    portfolio: 'https://dani.example.com',
    skills: ['UI/UX', 'Visual Design', 'ui/ux'],
    programmingLanguages: ['TypeScript'],
    tools: ['Figma'],
    achievements: ['- Shipped design system', '• Led 5 launches'],
  }
  assert.deepEqual(resumeContactItems(content), ['dani@example.com', '+1 555 0100', 'Austin, TX', 'https://dani.example.com'])
  assert.deepEqual(resumeSkillList(content), ['UI/UX', 'Visual Design', 'TypeScript', 'Figma'])
  assert.deepEqual(resumeBulletLines('First line\n- Second line'), ['First line', 'Second line'])
  assert.deepEqual(content.achievements.flatMap((item) => resumeBulletLines(item)), ['Shipped design system', 'Led 5 launches'])
})
