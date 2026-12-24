import { NextResponse } from 'next/server'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { createPortfolioCertificatePath } from '@/lib/portfolio-certificate-path'
import {
  detectPortfolioCertificateMimeType,
  isAllowedPortfolioCertificateFileName,
  portfolioCertificateMaxBytes,
  sanitizePortfolioCertificateFileName,
} from '@/lib/portfolio-certificates'
import { createPortfolioCertificateId } from '@/lib/portfolio-edit'
import { getPortfolioEditAccess } from '@/lib/portfolio-edit-access'
import { putPortfolioCertificateBlob } from '@/lib/profile-blob-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 30

type RouteContext = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'This upload request was not accepted.' }, { status: 403 })
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > portfolioCertificateMaxBytes + 64 * 1024) {
    return NextResponse.json({ error: 'Choose a certificate document under 4 MB.' }, { status: 413 })
  }

  const { id } = await params

  try {
    const access = await getPortfolioEditAccess(id)
    if (access.status === 'not_found') return NextResponse.json({ error: 'Portfolio not found.' }, { status: 404 })
    if (access.status === 'unauthenticated') {
      return NextResponse.json({ error: 'Sign in with the portfolio account before uploading a certificate.' }, { status: 401 })
    }
    if (access.status === 'forbidden') {
      return NextResponse.json({ error: 'Only the account that owns this portfolio can upload certificates.' }, { status: 403 })
    }

    let form: FormData
    try {
      form = await request.formData()
    } catch {
      return NextResponse.json({ error: 'Choose a PDF, DOCX, or image file under 4 MB.' }, { status: 400 })
    }

    const file = form.get('file')
    if (!(file instanceof File) || file.size === 0 || file.size > portfolioCertificateMaxBytes) {
      return NextResponse.json({ error: 'Choose a PDF, DOCX, JPG, PNG, or WebP file under 4 MB.' }, { status: 400 })
    }
    if (!isAllowedPortfolioCertificateFileName(file.name)) {
      return NextResponse.json({ error: 'Certificates can be PDF, DOCX, JPG, PNG, or WebP files.' }, { status: 400 })
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    const mimeType = detectPortfolioCertificateMimeType(bytes, file.name)
    if (!mimeType) {
      return NextResponse.json({ error: 'That file is not a valid PDF, DOCX, JPG, PNG, or WebP document.' }, { status: 400 })
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
      return NextResponse.json({ error: 'Document storage is temporarily unavailable. Please try again later.' }, { status: 503 })
    }

    const pathname = createPortfolioCertificatePath(access.userId, access.portfolio.id, mimeType)
    let blob: Awaited<ReturnType<typeof putPortfolioCertificateBlob>> | undefined
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        blob = await putPortfolioCertificateBlob(pathname, file, mimeType)
        break
      } catch (error) {
        if (attempt === 2) throw error
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt))
      }
    }
    if (!blob) throw new Error('Certificate upload did not return a stored file.')

    return NextResponse.json({
      certificate: {
        certificateId: createPortfolioCertificateId(),
        filePath: blob.pathname,
        fileName: sanitizePortfolioCertificateFileName(file.name),
        fileType: mimeType,
        fileSize: file.size,
      },
    }, { status: 201 })
  } catch (error) {
    console.error('Portfolio certificate upload failed:', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message.slice(0, 300) : 'Unknown error',
    })
    return NextResponse.json({ error: 'The certificate could not be uploaded. Please check your connection and try again.' }, { status: 500 })
  }
}
