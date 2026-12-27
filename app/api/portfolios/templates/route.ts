import { NextResponse } from 'next/server'
import { getAuth } from '@/lib/auth/server'
import type { PlanCode } from '@/lib/membership-types'
import { getMembershipContext } from '@/lib/membership'
import { listPortfolioTemplateOfferings } from '@/lib/portfolio-templates-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const sessionResult = await getAuth().getSession()
    const user = sessionResult.error ? undefined : sessionResult.data?.user

    let planCode: PlanCode = 'FREE'
    let isAdmin = false
    if (user?.id) {
      const membershipContext = await getMembershipContext(user, { includeUsage: false })
      isAdmin = membershipContext.isAdmin
      planCode = membershipContext.isAdmin ? 'PREMIUM' : membershipContext.membership.planCode
    }

    const templates = await listPortfolioTemplateOfferings({ planCode, isAdmin })
    return NextResponse.json({ templates, signedIn: Boolean(user?.id) }, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch (error) {
    console.error('Portfolio templates could not be loaded:', {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return NextResponse.json({ error: 'Portfolio templates could not be loaded right now. Please try again.' }, { status: 500 })
  }
}
