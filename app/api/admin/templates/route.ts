import { asc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { getCurrentAccount } from '@/lib/auth/admin'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { db } from '@/lib/db'
import { portfolioTemplates } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

const planCodes = ['FREE', 'GO', 'PRO', 'PREMIUM'] as const
const templateSchema = z.object({
  slug: z.string().trim().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500),
  layoutStyle: z.enum(['editorial', 'minimal', 'modern']),
  availablePlans: z.array(z.enum(planCodes)).max(planCodes.length),
  enabledForNewPortfolios: z.boolean(),
}).strict().superRefine((value, context) => {
  if (new Set(value.availablePlans).size !== value.availablePlans.length) {
    context.addIssue({ code: 'custom', message: 'Remove duplicate membership plans.' })
  }
})
const createSchema = templateSchema
const updateSchema = templateSchema.extend({ originalSlug: z.string().trim().min(1).max(100) }).strict()
const deleteSchema = z.object({ slug: z.string().trim().min(1).max(100) }).strict()

async function hasAdminAccess() {
  const current = await getCurrentAccount()
  return current.authenticated && canAccessAdmin(current.account)
}

export async function GET() {
  if (!(await hasAdminAccess())) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })
  try {
    const templates = await db.select().from(portfolioTemplates).orderBy(asc(portfolioTemplates.name))
    return NextResponse.json({ templates }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Admin portfolio templates could not be loaded:', error)
    return NextResponse.json({ error: 'Portfolio templates could not be loaded.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })
  if (!(await hasAdminAccess())) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })
  const body: unknown = await request.json().catch(() => null)
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Enter valid portfolio template settings.' }, { status: 400 })
  try {
    const now = new Date()
    const [template] = await db.insert(portfolioTemplates).values({ ...parsed.data, createdAt: now, updatedAt: now }).returning()
    return NextResponse.json({ template }, { status: 201 })
  } catch (error) {
    if (isUniqueConstraintError(error)) return NextResponse.json({ error: 'A template with that key or name already exists.' }, { status: 409 })
    console.error('Admin portfolio template could not be created:', error)
    return NextResponse.json({ error: 'Portfolio template could not be created.' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })
  if (!(await hasAdminAccess())) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })
  const body: unknown = await request.json().catch(() => null)
  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Enter valid portfolio template settings.' }, { status: 400 })
  const { originalSlug, ...values } = parsed.data
  try {
    const [template] = await db.update(portfolioTemplates).set({ ...values, updatedAt: new Date() })
      .where(eq(portfolioTemplates.slug, originalSlug)).returning()
    if (!template) return NextResponse.json({ error: 'Portfolio template not found.' }, { status: 404 })
    return NextResponse.json({ template })
  } catch (error) {
    if (isUniqueConstraintError(error)) return NextResponse.json({ error: 'A template with that key or name already exists.' }, { status: 409 })
    console.error('Admin portfolio template could not be updated:', error)
    return NextResponse.json({ error: 'Portfolio template could not be updated.' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })
  if (!(await hasAdminAccess())) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 })
  const body: unknown = await request.json().catch(() => null)
  const parsed = deleteSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Choose a valid portfolio template.' }, { status: 400 })
  try {
    const [deleted] = await db.delete(portfolioTemplates).where(eq(portfolioTemplates.slug, parsed.data.slug)).returning({ slug: portfolioTemplates.slug })
    if (!deleted) return NextResponse.json({ error: 'Portfolio template not found.' }, { status: 404 })
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error('Admin portfolio template could not be deleted:', error)
    return NextResponse.json({ error: 'Portfolio template could not be deleted.' }, { status: 500 })
  }
}

function isUniqueConstraintError(error: unknown) {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === '23505')
}
