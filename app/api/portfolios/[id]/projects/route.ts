import { NextResponse } from 'next/server'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { createPortfolioProjectPath } from '@/lib/portfolio-project-path'
import {
  isAllowedPortfolioProjectFileName,
  portfolioProjectFileMaxBytes,
  sanitizePortfolioProjectFileName,
  validatePortfolioProjectFile,
} from '@/lib/portfolio-project-files'
import { createPortfolioCertificateId } from '@/lib/portfolio-edit'
import { getPortfolioEditAccess } from '@/lib/portfolio-edit-access'
import { putPortfolioProjectBlob } from '@/lib/profile-blob-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 30

type RouteContext = { params: Promise<{ id: string }> }

const tooLargeMessage = 'Choose a project ZIP or code file under 4 MB.'

export async function POST(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'This upload request was not accepted.' }, { status: 403 })
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > portfolioProjectFileMaxBytes + 64 * 1024) {
    return NextResponse.json({ error: tooLargeMessage }, { status: 413 })
  }

  const { id } = await params

  try {
    const access = await getPortfolioEditAccess(id)
    if (access.status === 'not_found') return NextResponse.json({ error: 'Portfolio not found.' }, { status: 404 })
    if (access.status === 'unauthenticated') {
      return NextResponse.json({ error: 'Sign in with the portfolio account before uploading project files.' }, { status: 401 })
    }
    if (access.status === 'forbidden') {
      return NextResponse.json({ error: 'Only the account that owns this portfolio can upload project files.' }, { status: 403 })
    }

    let form: FormData
    try {
      form = await request.formData()
    } catch {
      return NextResponse.json({ error: tooLargeMessage }, { status: 400 })
    }

    const file = form.get('file')
    if (!(file instanceof File) || file.size === 0 || file.size > portfolioProjectFileMaxBytes) {
      return NextResponse.json({ error: tooLargeMessage }, { status: 400 })
    }
    if (!isAllowedPortfolioProjectFileName(file.name)) {
      return NextResponse.json({ error: 'Upload a ZIP archive or a code/text file such as HTML, JS, TS, PY, or Java.' }, { status: 400 })
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    const detected = validatePortfolioProjectFile(bytes, file.name)
    if (!detected) {
      return NextResponse.json({ error: 'That file is not a valid ZIP archive or readable code file.' }, { status: 400 })
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
      return NextResponse.json({ error: 'File storage is temporarily unavailable. Please try again later.' }, { status: 503 })
    }

    const pathname = createPortfolioProjectPath(access.userId, access.portfolio.id, detected.extension)
    let blob: Awaited<ReturnType<typeof putPortfolioProjectBlob>> | undefined
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        blob = await putPortfolioProjectBlob(pathname, file, detected.fileType)
        break
      } catch (error) {
        if (attempt === 2) throw error
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt))
      }
    }
    if (!blob) throw new Error('Project upload did not return a stored file.')

    return NextResponse.json({
      project: {
        projectId: createPortfolioCertificateId(),
        filePath: blob.pathname,
        fileName: sanitizePortfolioProjectFileName(file.name),
        fileType: detected.fileType,
        fileSize: file.size,
      },
    }, { status: 201 })
  } catch (error) {
    console.error('Portfolio project file upload failed:', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message.slice(0, 300) : 'Unknown error',
    })
    return NextResponse.json({ error: 'The project file could not be uploaded. Please check your connection and try again.' }, { status: 500 })
  }
}
