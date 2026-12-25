import 'server-only'
import { db, pool } from '@/lib/db'
import { resumeTemplates } from '@/lib/db/schema'
import type { PlanCode } from '@/lib/membership-types'
import {
  buildResumeTemplateOfferings,
  getResumeTemplateUnavailableMessage,
  isResumeTemplateAvailableForPlan,
  isResumeTemplateId,
  resolveResumeTemplateId,
  resumeTemplateDefinitions,
  type ResumeTemplateId,
  type ResumeTemplateOffering,
  type ResumeTemplateOverride,
} from '@/lib/resume-templates'

const schemaState = globalThis as typeof globalThis & { resumeTemplateSchemaReady?: Promise<void> }

async function applyResumeTemplateSchema() {
  await pool.query(`ALTER TABLE resumes ADD COLUMN IF NOT EXISTS template text NOT NULL DEFAULT 'modern'`)
  await pool.query(`CREATE TABLE IF NOT EXISTS resume_templates (
    id text PRIMARY KEY,
    name text NOT NULL UNIQUE,
    description text NOT NULL DEFAULT '',
    generation_guidance text NOT NULL DEFAULT '',
    available_plans jsonb NOT NULL DEFAULT '["FREE", "GO", "PRO", "PREMIUM"]'::jsonb CHECK (jsonb_typeof(available_plans) = 'array'),
    enabled_for_new_resumes boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`)

  for (const template of resumeTemplateDefinitions) {
    await pool.query(
      `INSERT INTO resume_templates (id, name, description, generation_guidance, available_plans, enabled_for_new_resumes)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)
       ON CONFLICT DO NOTHING`,
      [template.id, template.name, template.description, template.generationGuidance, JSON.stringify(template.availablePlans), template.enabledForNewResumes],
    )
  }
}

export function ensureResumeTemplateSchema() {
  if (!schemaState.resumeTemplateSchemaReady) {
    schemaState.resumeTemplateSchemaReady = applyResumeTemplateSchema().catch((error) => {
      schemaState.resumeTemplateSchemaReady = undefined
      throw error
    })
  }
  return schemaState.resumeTemplateSchemaReady
}

export async function listResumeTemplateOfferings(options: {
  planCode: PlanCode | null
  isAdmin: boolean
}): Promise<ResumeTemplateOffering[]> {
  await ensureResumeTemplateSchema()
  const rows = await db.select().from(resumeTemplates)
  const overrides: Record<string, ResumeTemplateOverride> = {}
  for (const row of rows) {
    if (!isResumeTemplateId(row.id)) continue
    overrides[row.id] = {
      name: row.name,
      description: row.description,
      availablePlans: row.availablePlans,
      enabledForNewResumes: row.enabledForNewResumes,
      generationGuidance: row.generationGuidance,
    }
  }
  return buildResumeTemplateOfferings({ planCode: options.planCode ?? 'FREE', isAdmin: options.isAdmin }, overrides)
}

export async function resolveResumeTemplateAccess(
  input: unknown,
  options: { planCode: PlanCode | null; isAdmin: boolean; requireEnabled?: boolean },
): Promise<{ template: ResumeTemplateId; definition: ResumeTemplateOffering; allowed: boolean; message: string | null }> {
  const template = resolveResumeTemplateId(input)
  const offerings = await listResumeTemplateOfferings(options)
  const definition = offerings.find((item) => item.id === template) ?? offerings[0]
  if (definition.available) return { template, definition, allowed: true, message: null }

  const requireEnabled = options.requireEnabled !== false
  const enabledAllowed = !requireEnabled || definition.enabled
  if (enabledAllowed && isResumeTemplateAvailableForPlan(definition, options)) {
    return { template, definition, allowed: true, message: null }
  }
  return {
    template,
    definition,
    allowed: false,
    message: enabledAllowed
      ? getResumeTemplateUnavailableMessage(definition)
      : 'The selected resume template is not available for new resumes right now. Choose another template.',
  }
}
