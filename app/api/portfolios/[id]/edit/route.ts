import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { recordAgentActivity } from '@/lib/agent-activity'
import { db } from '@/lib/db'
import { portfolios } from '@/lib/db/schema'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { isOwnedPortfolioCertificatePath } from '@/lib/portfolio-certificate-path'
import { isPortfolioCertificateMimeType, portfolioCertificateMaxBytes, sanitizePortfolioCertificateFileName } from '@/lib/portfolio-certificates'
import { isOwnedPortfolioProjectPath } from '@/lib/portfolio-project-path'
import { isPortfolioProjectFileType, portfolioProjectFileMaxBytes, sanitizePortfolioProjectFileName } from '@/lib/portfolio-project-files'
import { buildPortfolioHighlights, createPortfolioCertificateId, isPortfolioUuid, normalizePortfolioProjectLink, toEditablePortfolio, type EditableCertification } from '@/lib/portfolio-edit'
import { getPortfolioEditAccess } from '@/lib/portfolio-edit-access'
import { deleteProfileBlob } from '@/lib/profile-blob-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

const trimmed = (max: number) => z.string().trim().max(max)

const editSchema = z.object({
  name: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(140),
  location: trimmed(100),
  summary: z.string().trim().min(1).max(900),
  themeColor: z.string().trim().regex(/^#[\da-fA-F]{6}$/),
  contacts: z.array(z.object({ label: trimmed(100), value: trimmed(400) })).max(40),
  experience: z.array(z.object({ role: trimmed(180), company: trimmed(180), dates: trimmed(100), description: trimmed(1400) })).max(100),
  education: z.array(z.object({ degree: trimmed(180), school: trimmed(180), dates: trimmed(100) })).max(100),
  skills: z.array(z.string().trim().min(1).max(100)).max(200),
  highlights: z.array(z.object({
    title: trimmed(180),
    evidence: trimmed(1400),
    link: trimmed(500).optional(),
    projectId: z.string().trim().max(80).optional(),
    filePath: z.string().trim().max(500).optional(),
    fileName: z.string().trim().max(255).optional(),
    fileType: z.string().trim().max(120).optional(),
    fileSize: z.number().int().positive().optional(),
  })).max(100),
  resumeSections: z.array(z.object({
    title: trimmed(100),
    entries: z.array(z.string().trim().max(1200)).max(100),
    links: z.array(z.string().trim().max(500)).max(100).optional(),
  })).max(100),
  certifications: z.array(z.object({
    certificateId: z.string().trim().max(80).optional(),
    title: trimmed(180),
    issuer: trimmed(180).optional(),
    issueDate: trimmed(100).optional(),
    filePath: z.string().trim().max(500).optional(),
    fileName: z.string().trim().max(255).optional(),
    fileType: z.string().trim().max(120).optional(),
    fileSize: z.number().int().positive().optional(),
  })).max(50),
}).strict()

function accessErrorResponse(status: 'not_found' | 'unauthenticated' | 'forbidden') {
  if (status === 'not_found') return NextResponse.json({ error: 'Portfolio not found.' }, { status: 404 })
  if (status === 'unauthenticated') return NextResponse.json({ error: 'Sign in with the portfolio account to edit this profile.' }, { status: 401 })
  return NextResponse.json({ error: 'Only the account that owns this portfolio can edit it.' }, { status: 403 })
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params
  try {
    const access = await getPortfolioEditAccess(id)
    if (access.status !== 'authorized') return accessErrorResponse(access.status)
    return NextResponse.json({ portfolio: toEditablePortfolio(access.portfolio) })
  } catch (error) {
    console.error('Portfolio edit data could not be loaded:', {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return NextResponse.json({ error: 'Your portfolio could not be loaded right now. Please try again.' }, { status: 500 })
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'This update request was not accepted.' }, { status: 403 })
  }

  const { id } = await params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Enter valid portfolio details and try again.' }, { status: 400 })
  }

  const parsed = editSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Check the highlighted details and try again. Name, title, summary, and a valid theme color are required.' }, { status: 400 })
  }

  try {
    const access = await getPortfolioEditAccess(id)
    if (access.status !== 'authorized') return accessErrorResponse(access.status)

    const { portfolio, userId } = access
    const data = parsed.data

    const contacts = data.contacts
      .map((contact) => ({ label: contact.label.trim(), value: contact.value.trim() }))
      .filter((contact) => contact.label && contact.value)

    const experience = data.experience.filter((item) => item.role || item.company || item.dates || item.description)
    const education = data.education.filter((item) => item.degree || item.school || item.dates)
    const highlights = data.highlights
      .map((item) => {
        const fileType = (item.fileType ?? '').trim()
        const filePath = (item.filePath ?? '').trim()
        const hasFile = Boolean(
          filePath
          && item.fileName
          && isPortfolioProjectFileType(fileType)
          && typeof item.fileSize === 'number'
          && item.fileSize > 0
          && item.fileSize <= portfolioProjectFileMaxBytes
          && isOwnedPortfolioProjectPath(userId, portfolio.id, filePath),
        )
        const projectId = isPortfolioUuid(item.projectId) ? item.projectId : createPortfolioCertificateId()
        if (hasFile && item.fileName && typeof item.fileSize === 'number') {
          return {
            title: item.title.trim(),
            evidence: item.evidence.trim(),
            projectId,
            filePath,
            fileName: sanitizePortfolioProjectFileName(item.fileName),
            fileType,
            fileSize: item.fileSize,
          }
        }
        return {
          title: item.title.trim(),
          evidence: item.evidence.trim(),
          link: normalizePortfolioProjectLink(item.link) ?? '',
          projectId,
        }
      })
      .filter((item) => item.title || item.evidence || ('filePath' in item && item.filePath))
    const resumeSections = data.resumeSections
      .map((section) => {
        const pairs = section.entries
          .map((entry, index) => ({
            entry: entry.trim(),
            link: normalizePortfolioProjectLink(section.links?.[index]) ?? '',
          }))
          .filter((pair) => pair.entry)
        return {
          title: section.title.trim(),
          entries: pairs.map((pair) => pair.entry),
          links: pairs.map((pair) => pair.link),
        }
      })
      .filter((section) => section.title && section.entries.length > 0)
    const skills = Array.from(new Set(data.skills.map((skill) => skill.trim()).filter(Boolean)))

    const certifications: EditableCertification[] = data.certifications
      .filter((item) => item.title.trim())
      .map((item) => {
        const base: EditableCertification = {
          certificateId: isPortfolioUuid(item.certificateId) ? item.certificateId : createPortfolioCertificateId(),
          title: item.title.trim().slice(0, 180),
          issuer: (item.issuer ?? '').trim().slice(0, 180),
          issueDate: (item.issueDate ?? '').trim().slice(0, 100),
        }
        const fileType = (item.fileType ?? '').trim()
        const filePath = (item.filePath ?? '').trim()
        if (
          filePath
          && item.fileName
          && isPortfolioCertificateMimeType(fileType)
          && typeof item.fileSize === 'number'
          && item.fileSize > 0
          && item.fileSize <= portfolioCertificateMaxBytes
          && isOwnedPortfolioCertificatePath(userId, portfolio.id, filePath)
        ) {
          return {
            ...base,
            filePath,
            fileName: sanitizePortfolioCertificateFileName(item.fileName),
            fileType,
            fileSize: item.fileSize,
          }
        }
        return base
      })

    const nextHighlights = buildPortfolioHighlights(portfolio.highlights, {
      contacts,
      highlights,
      resumeSections,
      certifications,
    })

    const [updated] = await db
      .update(portfolios)
      .set({
        name: data.name,
        title: data.title,
        location: data.location || null,
        summary: data.summary,
        themeColor: data.themeColor.toLowerCase(),
        experience,
        skills,
        education,
        highlights: nextHighlights,
      })
      .where(and(eq(portfolios.id, portfolio.id), eq(portfolios.ownerUserId, userId)))
      .returning()

    if (!updated) return NextResponse.json({ error: 'Portfolio not found.' }, { status: 404 })

    const keptCertificatePaths = new Set(
      nextHighlights
        .filter((item) => item.kind === 'certification' && item.filePath)
        .map((item) => item.filePath as string),
    )
    const removedCertificatePaths = portfolio.highlights
      .filter((item) => item.kind === 'certification' && item.filePath)
      .map((item) => item.filePath as string)
      .filter((filePath) => !keptCertificatePaths.has(filePath) && isOwnedPortfolioCertificatePath(userId, portfolio.id, filePath))

    const keptProjectPaths = new Set(
      nextHighlights
        .filter((item) => item.kind === 'highlight' && item.filePath)
        .map((item) => item.filePath as string),
    )
    const removedProjectPaths = portfolio.highlights
      .filter((item) => item.kind === 'highlight' && item.filePath)
      .map((item) => item.filePath as string)
      .filter((filePath) => !keptProjectPaths.has(filePath) && isOwnedPortfolioProjectPath(userId, portfolio.id, filePath))

    if (removedCertificatePaths.length > 0 || removedProjectPaths.length > 0) {
      await Promise.allSettled([...removedCertificatePaths, ...removedProjectPaths].map((filePath) => deleteProfileBlob(filePath)))
    }

    try {
      await recordAgentActivity({
        userId,
        eventType: 'portfolio_profile_updated',
        summary: 'Updated a portfolio profile and its certifications.',
        details: { portfolioId: updated.id, slug: updated.slug, certificationCount: certifications.length },
      })
    } catch (activityError) {
      console.error('Portfolio update activity could not be recorded:', {
        name: activityError instanceof Error ? activityError.name : 'UnknownError',
      })
    }

    return NextResponse.json({ portfolio: toEditablePortfolio(updated), savedAt: new Date().toISOString() })
  } catch (error) {
    console.error('Portfolio profile update failed:', {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return NextResponse.json({ error: 'Your changes could not be saved just now. Please try again.' }, { status: 500 })
  }
}
