import { NextResponse } from 'next/server'
import { getAuth } from '@/lib/auth/server'
import { createPortfolioPortraitPath } from '@/lib/portfolio-photo-path'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { getFeatureUpgradeMessage, getMembershipContext } from '@/lib/membership'
import { putPublicProfileBlob } from '@/lib/profile-blob-storage'
import { getPortfolioPortraitMimeType, portfolioPortraitMaxBytes } from '@/lib/portfolio-upload-limits'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 30

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'This upload request was not accepted.' }, { status: 403 })
  }

  try {
    const formPromise = request.formData().catch(() => null)

    const sessionResult = await getAuth().getSession()
    const user = sessionResult.data?.user
    if (sessionResult.error || !user?.id) {
      return NextResponse.json({ error: 'Sign in before uploading a portfolio portrait.' }, { status: 401 })
    }

    const membershipContext = await getMembershipContext(user, { includeUsage: false })
    const memberPlan = membershipContext.membership?.plan
    if (!membershipContext.isAdmin && (!memberPlan?.allowPortfolioBuilder || memberPlan.monthlyPortfolioLimit === 0)) {
      return NextResponse.json({ error: getFeatureUpgradeMessage(memberPlan?.code ?? 'FREE', 'Portfolio generation') }, { status: 403 })
    }

    const form = await formPromise
    if (!form) {
      return NextResponse.json({ error: 'Choose a JPG, PNG, or WebP portrait up to 3 MB.' }, { status: 400 })
    }

    const portrait = form.get('portrait')
    if (!(portrait instanceof File) || portrait.size === 0 || portrait.size > portfolioPortraitMaxBytes) {
      return NextResponse.json({ error: 'Choose a JPG, PNG, or WebP portrait up to 3 MB after optimization.' }, { status: 400 })
    }

    const portraitMimeType = getPortfolioPortraitMimeType(new Uint8Array(await portrait.arrayBuffer()))
    if (!portraitMimeType) {
      return NextResponse.json({ error: 'That photo is not a supported JPG, PNG, or WebP image. Choose another photo and try again.' }, { status: 400 })
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
      return NextResponse.json({ error: 'Portrait storage is temporarily unavailable. Please try again later.' }, { status: 503 })
    }

    const pathname = createPortfolioPortraitPath(user.id, portraitMimeType)
    let blob: Awaited<ReturnType<typeof putPublicProfileBlob>> | undefined
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        blob = await putPublicProfileBlob(pathname, portrait, portraitMimeType)
        break
      } catch (error) {
        if (attempt === 2) throw error
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt))
      }
    }

    if (!blob) throw new Error('Portfolio portrait upload did not return a stored file.')
    return NextResponse.json({ portraitPath: blob.pathname }, { status: 201 })
  } catch (error) {
    console.error('Portfolio portrait upload failed:', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message.slice(0, 300) : 'Unknown error',
    })
    return NextResponse.json({ error: 'The portrait could not be uploaded. Please check your connection and try again.' }, { status: 500 })
  }
}
