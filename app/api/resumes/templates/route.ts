import { NextResponse } from 'next/server'
import { getAuth } from '@/lib/auth/server'
import type { PlanCode } from '@/lib/membership-types'
import { getMembershipContext } from '@/lib/membership'
import { listResumeTemplateOfferings } from '@/lib/resume-templates-server'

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

    const templates = await listResumeTemplateOfferings({ planCode, isAdmin })
    return NextResponse.json({ templates }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Resume templates could not be loaded:', {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return NextResponse.json({ error: 'Resume templates could not be loaded right now. Please try again.' }, { status: 500 })
  }
}
