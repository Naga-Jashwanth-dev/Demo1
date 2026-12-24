import assert from 'node:assert/strict'
import test from 'node:test'
import { z } from 'zod'
import { portfolioProfileSchema } from '../lib/portfolio-generation.ts'
import { resumeGenerationSchema } from '../lib/resume-builder.ts'

function findPropertiesMissingFromRequired(node, path = '#', failures = []) {
  if (!node || typeof node !== 'object') return failures
  if (Array.isArray(node)) {
    node.forEach((item, index) => findPropertiesMissingFromRequired(item, `${path}[${index}]`, failures))
    return failures
  }

  if (node.type === 'object' && node.properties) {
    const required = new Set(Array.isArray(node.required) ? node.required : [])
    for (const [key, value] of Object.entries(node.properties)) {
      if (!required.has(key)) failures.push(`${path}.${key}`)
      findPropertiesMissingFromRequired(value, `${path}.${key}`, failures)
    }
  }

  for (const key of ['items', 'additionalProperties']) {
    if (node[key] && typeof node[key] === 'object') findPropertiesMissingFromRequired(node[key], `${path}.${key}`, failures)
  }
  for (const [name, definition] of Object.entries(node.$defs ?? node.definitions ?? {})) {
    findPropertiesMissingFromRequired(definition, `${path}.$defs.${name}`, failures)
  }

  return failures
}

test('portfolio generation schema lists every property as required for strict JSON-schema providers', () => {
  const jsonSchema = z.toJSONSchema(portfolioProfileSchema)
  assert.deepEqual(findPropertiesMissingFromRequired(jsonSchema), [])
})

test('resume generation schema lists every property as required for strict JSON-schema providers', () => {
  const jsonSchema = z.toJSONSchema(resumeGenerationSchema)
  assert.deepEqual(findPropertiesMissingFromRequired(jsonSchema), [])
})
