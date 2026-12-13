import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getCurrentAccount } from '@/lib/auth/admin'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { db } from '@/lib/db'
import { membershipPlans, memberships } from '@/lib/db/schema'
import { razorpayCheckoutSchema } from '@/lib/membership-checkout-schema'
import type { BillingInterval } from '@/lib/membership-types'
import {
  cancelRazorpaySubscription,
  createRazorpaySubscription,
  getRazorpayKeyId,
  getRazorpaySubscription,
} from '@/lib/razorpay'
import { getOrCreateRazorpayPlan, syncRazorpaySubscription } from '@/lib/razorpay-membership'
import { isSameOriginRequest } from '@/lib/membership-billing'
import { getMembershipIntervalPrice, getMembershipSubscriptionTotalCount } from '@/lib/membership-pricing'
import { toRazorpayMinorUnits } from '@/lib/razorpay-pricing'

export const dynamic = 'force-dynamic'

const reusableSubscriptionStatuses = new Set(['created', 'authenticated'])
const nonTerminalSubscriptionStatuses = new Set(['created', 'authenticated', 'active', 'pending', 'halted', 'paused'])

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'This billing request was rejected.' }, { status: 403 })
  }

  const current = await getCurrentAccount()
  if (!current.authenticated || !current.account?.id) {
    return NextResponse.json({ error: 'Sign in to choose a membership plan.' }, { status: 401 })
  }
  if (canAccessAdmin(current.account)) {
    return NextResponse.json({ error: 'Administrator accounts do not use member subscriptions.' }, { status: 403 })
  }

  const parsed = razorpayCheckoutSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Choose a valid membership plan and billing interval.' }, { status: 400 })

  const [plan] = await db.select()
    .from(membershipPlans)
    .where(and(eq(membershipPlans.code, parsed.data.planCode), eq(membershipPlans.isActive, true)))
    .limit(1)
  if (!plan) return NextResponse.json({ error: 'This membership plan is not available.' }, { status: 404 })

  const configuredPrice = getMembershipIntervalPrice(plan, parsed.data.billingInterval)
  if (configuredPrice === null || configuredPrice <= 0) {
    return NextResponse.json({ error: 'This billing interval is not currently available.' }, { status: 409 })
  }

  const currency = plan.currency.toUpperCase()
  const amountMinor = toRazorpayMinorUnits(configuredPrice, currency)
  if (!amountMinor || !/^[A-Z]{3}$/.test(currency)) {
    return NextResponse.json({ error: 'This plan has an unsupported price or currency configuration.' }, { status: 409 })
  }
  const totalCount = getMembershipSubscriptionTotalCount(parsed.data.billingInterval)

  try {
    const razorpayPlanId = await getOrCreateRazorpayPlan({
      planCode: plan.code as 'GO' | 'PRO' | 'PREMIUM',
      displayName: plan.displayName,
      description: plan.description,
      interval: parsed.data.billingInterval as Exclude<BillingInterval, 'manual'>,
      amountMinor,
      currency,
    })

    await db.insert(memberships).values({
      userId: current.account.id,
      planCode: 'FREE',
      status: 'active',
      billingInterval: 'manual',
      startsAt: new Date(),
      updatedByUserId: null,
    }).onConflictDoNothing({ target: memberships.userId })

    const result = await db.transaction(async (tx) => {
      const [existingMembership] = await tx.select({ razorpaySubscriptionId: memberships.razorpaySubscriptionId })
        .from(memberships)
        .where(eq(memberships.userId, current.account!.id))
        .for('update')
        .limit(1)

      if (!existingMembership) return { kind: 'error' as const }

      if (existingMembership.razorpaySubscriptionId) {
        const existingSubscription = await getRazorpaySubscription(existingMembership.razorpaySubscriptionId)
        const notes = existingSubscription.notes ?? {}
        const ownedByCurrentAccount = notes.userId === current.account!.id
        const sameSelection = notes.planCode === plan.code && notes.billingInterval === parsed.data.billingInterval

        if (
          reusableSubscriptionStatuses.has(existingSubscription.status) &&
          ownedByCurrentAccount &&
          sameSelection &&
          existingSubscription.total_count === totalCount
        ) {
          return { kind: 'ready' as const, subscriptionId: existingSubscription.id }
        }
        if (
          existingSubscription.status === 'created' &&
          ownedByCurrentAccount &&
          sameSelection &&
          existingSubscription.total_count !== totalCount
        ) {
          const canceledSubscription = await cancelRazorpaySubscription(existingSubscription.id, false)
          if (!['cancelled', 'canceled'].includes(canceledSubscription.status)) {
            return { kind: 'conflict' as const, activeSubscription: null }
          }
        } else if (nonTerminalSubscriptionStatuses.has(existingSubscription.status)) {
          return {
            kind: 'conflict' as const,
            activeSubscription: existingSubscription.status === 'active' ? existingSubscription : null,
          }
        }
      }

      const subscription = await createRazorpaySubscription({
        planId: razorpayPlanId,
        totalCount,
        notes: {
          userId: current.account!.id,
          planCode: plan.code,
          billingInterval: parsed.data.billingInterval,
        },
      })

      await tx.update(memberships)
        .set({
          razorpaySubscriptionId: subscription.id,
          status: 'pending',
          updatedAt: new Date(),
        })
        .where(eq(memberships.userId, current.account!.id))

      return { kind: 'ready' as const, subscriptionId: subscription.id }
    })

    if (result.kind === 'conflict') {
      if (result.activeSubscription) await syncRazorpaySubscription(result.activeSubscription)
      return NextResponse.json({ error: 'An existing subscription is still in progress. Complete or resolve it before choosing another plan.' }, { status: 409 })
    }
    if (result.kind !== 'ready') {
      return NextResponse.json({ error: 'Your membership could not be prepared for checkout.' }, { status: 409 })
    }

    return NextResponse.json({
      keyId: getRazorpayKeyId(),
      subscriptionId: result.subscriptionId,
      name: plan.displayName,
      description: `${plan.displayName} membership · ${parsed.data.billingInterval}`,
      currency,
      amount: configuredPrice,
      prefill: {
        name: current.account.name ?? '',
        email: current.account.email,
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Razorpay subscription checkout could not be created:', error)
    const statusCode = error instanceof Error
      ? Number(/^Razorpay request failed \((\d{3})\)\.$/.exec(error.message)?.[1])
      : 0
    const credentialsMissing = error instanceof Error
      && /Razorpay credentials are (?:not configured|incomplete)/i.test(error.message)
    const baseMessage = credentialsMissing
      ? 'Secure membership checkout is not configured yet. Please try again later.'
      : statusCode === 401 || statusCode === 403
        ? 'Razorpay rejected the API credentials. Check that the Key ID and Secret are a matching active pair.'
        : 'Razorpay checkout is temporarily unavailable. Please try again.'
    const detail = error instanceof Error ? error.message : String(error)
    const message = process.env.NODE_ENV === 'production' ? baseMessage : `${baseMessage} [debug: ${detail}]`
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
