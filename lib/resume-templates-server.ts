import { pool } from '@/lib/db'
import type { PlanCode } from '@/lib/membership-types'
import {
  getResumeTemplateDefinition,
  getResumeTemplateUnavailableMessage,
  isResumeTemplateAvailableForPlan,
  resolveResumeTemplateId,
  type ResumeTemplateDefinition,
  type ResumeTemplateId,
} from '@/lib/resume-templates'

const schemaState = globalThis as typeof globalThis & { resumeTemplateSchemaReady?: Promise<void> }

export function ensureResumeTemplateSchema() {
  if (!schemaState.resumeTemplateSchemaReady) {
    schemaState.resumeTemplateSchemaReady = pool
      .query(`ALTER TABLE resumes ADD COLUMN IF NOT EXISTS template text NOT NULL DEFAULT 'modern'`)
      .then(() => undefined)
      .catch((error) => {
        schemaState.resumeTemplateSchemaReady = undefined
        throw error
      })
  }
  return schemaState.resumeTemplateSchemaReady
}

export function resolveResumeTemplateAccess(
  input: unknown,
  options: { planCode: PlanCode | null; isAdmin: boolean },
): { template: ResumeTemplateId; definition: ResumeTemplateDefinition; allowed: boolean; message: string | null } {
  const template = resolveResumeTemplateId(input)
  const definition = getResumeTemplateDefinition(template)
  if (isResumeTemplateAvailableForPlan(definition, options)) return { template, definition, allowed: true, message: null }
  return { template, definition, allowed: false, message: getResumeTemplateUnavailableMessage(definition) }
}
