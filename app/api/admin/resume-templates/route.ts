import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { getCurrentAccount } from '@/lib/auth/admin'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { db } from '@/lib/db'
import { resumeTemplates } from '@/lib/db/schema'
import { resumeTemplateSchema } from '@/lib/resume-templates'
import { ensureResumeTemplateSchema, listResumeTemplateOfferings } from '@/lib/resume-templates-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const planCodes = ['FREE', 'GO', 'PRO', 'PREMIUM'] as const
const updateSchema = z.object({
  id: resumeTemplateSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500),
  generationGuidance: z.string().trim().min(20).max(2000),
  availablePlans: z.array(z.enum(planCodes)).max(planCodes.length),
  enabledForNewResumes: z.boolean(),
}).strict().superRefine((value, context) => {
  if (new Set(value.availablePlans).size !== value.availablePlans.length) {
    context.addIssue({ code: 'custom', message: 'Remove duplicate membership plans.' })
  }
})

async function hasAdminAccess() {
  const current = await getCurrentAccount()
  return current.authenticated && canAccessAdmin(current.account)
}

export async function GET() {
  if (!(await hasAdminAccess())) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })
  try {
    const templates = await listResumeTemplateOfferings({ planCode: null, isAdmin: true })
    return NextResponse.json({ templates }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Admin resume templates could not be loaded:', error)
    return NextResponse.json({ error: 'Resume templates could not be loaded.' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })
  if (!(await hasAdminAccess())) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })
  const body: unknown = await request.json().catch(() => null)
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Enter valid resume template settings.' }, { status: 400 })
  try {
    await ensureResumeTemplateSchema()
    const { id, ...values } = parsed.data
    const [template] = await db.update(resumeTemplates).set({ ...values, updatedAt: new Date() })
      .where(eq(resumeTemplates.id, id)).returning({ id: resumeTemplates.id })
    if (!template) return NextResponse.json({ error: 'Resume template not found.' }, { status: 404 })
    const templates = await listResumeTemplateOfferings({ planCode: null, isAdmin: true })
    return NextResponse.json({ template: templates.find((item) => item.id === id) ?? null })
  } catch (error) {
    if (isUniqueConstraintError(error)) return NextResponse.json({ error: 'A resume template with that name already exists.' }, { status: 409 })
    console.error('Admin resume template could not be updated:', error)
    return NextResponse.json({ error: 'Resume template could not be updated.' }, { status: 500 })
  }
}

function isUniqueConstraintError(error: unknown) {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === '23505')
}
