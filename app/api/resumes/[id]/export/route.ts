import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { getCurrentAccount } from '@/lib/auth/admin'
import { db } from '@/lib/db'
import { resumes } from '@/lib/db/schema'
import { getMembershipContext } from '@/lib/membership'
import { resumeContentSchema } from '@/lib/resume-builder'
import { buildResumeDocx } from '@/lib/resume-export-docx'
import { buildResumePdf } from '@/lib/resume-export-pdf'
import { isResumeTemplateId, resolveResumeTemplateId, type ResumeTemplateId } from '@/lib/resume-templates'
import { ensureResumeTemplateSchema, resolveResumeTemplateAccess } from '@/lib/resume-templates-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) return NextResponse.json({ error: 'Sign in to export a resume.' }, { status: 401 })
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Resume not found.' }, { status: 404 })

  const isAdmin = canAccessAdmin(current.account)
  const filters = isAdmin ? eq(resumes.id, id) : and(eq(resumes.id, id), eq(resumes.ownerUserId, current.account.id))
  await ensureResumeTemplateSchema()
  const [resume] = await db.select({ id: resumes.id, title: resumes.title, template: resumes.template, content: resumes.content }).from(resumes).where(filters).limit(1)
  if (!resume) return NextResponse.json({ error: 'Resume not found.' }, { status: 404 })

  const content = resumeContentSchema.safeParse(resume.content)
  if (!content.success) return NextResponse.json({ error: 'This saved resume cannot be exported.' }, { status: 422 })
  const searchParams = new URL(request.url).searchParams
  const format = searchParams.get('format')
  if (format !== 'pdf' && format !== 'docx') return NextResponse.json({ error: 'Choose PDF or DOCX format.' }, { status: 400 })

  let template: ResumeTemplateId = resolveResumeTemplateId(resume.template)
  const templateParam = searchParams.get('template')
  if (templateParam) {
    if (!isResumeTemplateId(templateParam)) return NextResponse.json({ error: 'Choose a valid resume template.' }, { status: 400 })
    template = templateParam
  }

  if (!isAdmin) {
    const membershipContext = await getMembershipContext(current.account, { includeUsage: false })
    if (!membershipContext.isAdmin) {
      const templateAccess = await resolveResumeTemplateAccess(template, {
        planCode: membershipContext.membership.plan.code,
        isAdmin: false,
        requireEnabled: false,
      })
      if (!templateAccess.allowed) {
        return NextResponse.json({ error: templateAccess.message ?? 'Choose a template included with your membership.' }, { status: 403 })
      }
    }
  }

  const safeName = (resume.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'resume')
  const file = format === 'pdf'
    ? await buildResumePdf(content.data, resume.title, template)
    : await buildResumeDocx(content.data, resume.title, template)
  return new NextResponse(file, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename="${safeName}.${format}"`,
      'Content-Type': format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    },
  })
}
