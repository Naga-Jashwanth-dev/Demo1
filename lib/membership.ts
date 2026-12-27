import { and, count, eq, gte, gt, lt, sql } from 'drizzle-orm'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import { db } from '@/lib/db'
import { appBuilderHistory, generatedApps, membershipPlans, memberships, membershipUsage, resumes } from '@/lib/db/schema'
import type { BillingInterval, MembershipMetric, MembershipPlanView, MembershipStatus, MembershipSummary, MembershipUsageView, PlanCode } from '@/lib/membership-types'

export type MembershipAccountIdentity = {
  id: string
  email?: string | null
  emailVerified?: boolean | null
  role?: string | string[] | null
  createdAt?: Date | null
}

export type MembershipContext =
  | { isAdmin: true; membership: null }
  | { isAdmin: false; membership: MembershipSummary }

const usagePropertyByMetric: Record<MembershipMetric, keyof MembershipUsageView> = {
  chat_messages: 'chatMessages',
  portfolio_generations: 'portfolioGenerations',
  document_generations: 'documentGenerations',
  image_generations: 'imageGenerations',
  resume_generations: 'resumeGenerations',
  app_generations: 'appGenerations',
}

export function isPlanCode(value: string | null | undefined): value is PlanCode {
  return value === 'FREE' || value === 'GO' || value === 'PRO' || value === 'PREMIUM'
}

export function getMembershipPeriodStart(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`
}

export function resolveMembershipStatus(
  assignment: { status: string; endsAt: Date | null } | null,
  now = new Date(),
): MembershipStatus {
  if (!assignment) return 'active'
  if (assignment.status === 'canceled') return 'canceled'
  if (assignment.status === 'expired' || (assignment.endsAt && assignment.endsAt.getTime() <= now.getTime())) return 'expired'
  return 'active'
}

function toPlanView(plan: typeof membershipPlans.$inferSelect): MembershipPlanView {
  return {
    code: isPlanCode(plan.code) ? plan.code : 'FREE',
    displayName: plan.displayName,
    description: plan.description,
    monthlyPrice: plan.monthlyPrice === null ? null : Number(plan.monthlyPrice),
    yearlyPrice: plan.yearlyPrice === null ? null : Number(plan.yearlyPrice),
    currency: plan.currency,
    monthlyChatLimit: plan.monthlyChatLimit,
    monthlyPortfolioLimit: plan.monthlyPortfolioLimit,
    monthlyDocumentLimit: plan.monthlyDocumentLimit,
    monthlyImageLimit: plan.monthlyImageLimit,
    monthlyResumeLimit: plan.monthlyResumeLimit,
    monthlyAppLimit: plan.monthlyAppLimit,
    allowAiChat: plan.allowAiChat,
    allowAppBuilder: plan.allowAppBuilder,
    allowPortfolioBuilder: plan.allowPortfolioBuilder,
    allowDocumentAnalysis: plan.allowDocumentAnalysis,
    allowImageGeneration: plan.allowImageGeneration,
    allowFileUploads: plan.allowFileUploads,
    allowAdvancedModels: plan.allowAdvancedModels,
    allowAgentTools: plan.allowAgentTools,
    isActive: plan.isActive,
  }
}

function zeroUsage(): MembershipUsageView {
  return { chatMessages: 0, portfolioGenerations: 0, documentGenerations: 0, imageGenerations: 0, resumeGenerations: 0, appGenerations: 0 }
}

async function getUsageForUser(userId: string): Promise<MembershipUsageView> {
  const periodStart = getMembershipPeriodStart()
  const [rows, [resumeCount], [generatedAppCount], [appHistoryCount]] = await Promise.all([
    db.select({ metric: membershipUsage.metric, usageCount: membershipUsage.usageCount })
      .from(membershipUsage)
      .where(and(eq(membershipUsage.userId, userId), eq(membershipUsage.periodStart, periodStart))),
    db.select({ total: count() }).from(resumes)
      .where(and(eq(resumes.ownerUserId, userId), gte(resumes.createdAt, new Date(`${periodStart}T00:00:00.000Z`)))),
    db.select({ total: count() }).from(generatedApps)
      .where(and(eq(generatedApps.userId, userId), gte(generatedApps.createdAt, new Date(`${periodStart}T00:00:00.000Z`)))),
    db.select({ total: count() }).from(appBuilderHistory)
      .where(and(eq(appBuilderHistory.userId, userId), gte(appBuilderHistory.createdAt, new Date(`${periodStart}T00:00:00.000Z`)))),
  ])

  const usage = zeroUsage()
  for (const row of rows) {
    if (Object.hasOwn(usagePropertyByMetric, row.metric)) {
      usage[usagePropertyByMetric[row.metric as MembershipMetric]] = row.usageCount
    }
  }
  usage.resumeGenerations = Math.max(usage.resumeGenerations, Number(resumeCount?.total ?? 0))
  usage.appGenerations = Math.max(usage.appGenerations, Number(generatedAppCount?.total ?? 0) + Number(appHistoryCount?.total ?? 0))
  return usage
}

export async function getMembershipContext(
  account: MembershipAccountIdentity,
  options: { includeUsage?: boolean } = {},
): Promise<MembershipContext> {
  if (canAccessAdmin(account)) return { isAdmin: true, membership: null }

  const includeUsage = options.includeUsage !== false
  const [assignmentRows, planRows, usage] = await Promise.all([
    db
      .select({
        planCode: memberships.planCode,
        status: memberships.status,
        startsAt: memberships.startsAt,
        endsAt: memberships.endsAt,
        billingInterval: memberships.billingInterval,
        razorpaySubscriptionId: memberships.razorpaySubscriptionId,
      })
      .from(memberships)
      .where(eq(memberships.userId, account.id))
      .limit(1),
    db.select().from(membershipPlans),
    includeUsage ? getUsageForUser(account.id) : Promise.resolve(zeroUsage()),
  ])

  const assignment = assignmentRows[0]
  if (!assignment) {
    // First visit for this account: create the FREE row the dashboard expects, without writing on every request.
    await db.insert(memberships).values({
      userId: account.id,
      planCode: 'FREE',
      status: 'active',
      startsAt: account.createdAt ?? new Date(),
      billingInterval: 'manual',
    }).onConflictDoNothing()
  }

  const assignedPlanCode: PlanCode = isPlanCode(assignment?.planCode) ? assignment.planCode : 'FREE'
  const assignedPlan = planRows.find((row) => row.code === assignedPlanCode)
  const freePlan = planRows.find((row) => row.code === 'FREE')

  if (!freePlan && !assignedPlan) throw new Error('Membership plans are not configured.')

  const status = resolveMembershipStatus(assignment ? { status: assignment.status, endsAt: assignment.endsAt } : null)
  const effectivePlan = status === 'active' ? assignedPlan ?? freePlan : freePlan
  if (!effectivePlan) throw new Error('The assigned membership plan is not available.')

  const plan = toPlanView(effectivePlan)
  const membership: MembershipSummary = {
    plan,
    planCode: plan.code,
    assignedPlanCode,
    status,
    startsAt: assignment?.startsAt.toISOString() ?? account.createdAt?.toISOString() ?? null,
    endsAt: assignment?.endsAt?.toISOString() ?? null,
    billingInterval: assignment?.billingInterval === 'monthly' || assignment?.billingInterval === 'quarterly' || assignment?.billingInterval === 'yearly'
      ? assignment.billingInterval as BillingInterval
      : 'manual',
    billingProvider: assignment?.razorpaySubscriptionId && assignment.status !== 'pending' ? 'razorpay' : 'manual',
    hasRazorpaySubscription: Boolean(assignment?.razorpaySubscriptionId && assignment.status !== 'pending'),
    cancelAtPeriodEnd: assignment?.status === 'canceling' && status === 'active',
    usage,
  }

  return { isAdmin: false, membership }
}

export async function getMembershipDashboard(account: MembershipAccountIdentity) {
  const context = await getMembershipContext(account)
  if (context.isAdmin) return { isAdmin: true, membership: null, plans: [] } as const

  const plans = await db
    .select()
    .from(membershipPlans)
    .orderBy(membershipPlans.monthlyChatLimit)

  return {
    isAdmin: false,
    membership: context.membership,
    plans: plans.map(toPlanView),
  } as const
}

export async function synchronizeSavedResumeUsage(userId: string) {
  const periodStart = getMembershipPeriodStart()
  const [resumeCount] = await db
    .select({ total: count() })
    .from(resumes)
    .where(and(eq(resumes.ownerUserId, userId), gte(resumes.createdAt, new Date(`${periodStart}T00:00:00.000Z`))))

  await db.insert(membershipUsage)
    .values({ userId, periodStart, metric: 'resume_generations', usageCount: Number(resumeCount?.total ?? 0) })
    .onConflictDoUpdate({
      target: [membershipUsage.userId, membershipUsage.periodStart, membershipUsage.metric],
      set: {
        usageCount: sql`GREATEST(${membershipUsage.usageCount}, EXCLUDED.usage_count)`,
        updatedAt: new Date(),
      },
    })
}

export async function synchronizeGeneratedAppUsage(userId: string) {
  const periodStart = getMembershipPeriodStart()
  const [[generatedAppCount], [appHistoryCount]] = await Promise.all([
    db.select({ total: count() }).from(generatedApps)
      .where(and(eq(generatedApps.userId, userId), gte(generatedApps.createdAt, new Date(`${periodStart}T00:00:00.000Z`)))),
    db.select({ total: count() }).from(appBuilderHistory)
      .where(and(eq(appBuilderHistory.userId, userId), gte(appBuilderHistory.createdAt, new Date(`${periodStart}T00:00:00.000Z`)))),
  ])
  const totalUsage = Number(generatedAppCount?.total ?? 0) + Number(appHistoryCount?.total ?? 0)

  await db.insert(membershipUsage)
    .values({ userId, periodStart, metric: 'app_generations', usageCount: totalUsage })
    .onConflictDoUpdate({
      target: [membershipUsage.userId, membershipUsage.periodStart, membershipUsage.metric],
      set: {
        usageCount: sql`GREATEST(${membershipUsage.usageCount}, EXCLUDED.usage_count)`,
        updatedAt: new Date(),
      },
    })
}

export async function reserveMonthlyUsage(userId: string, metric: MembershipMetric, limit: number) {
  if (limit <= 0) return { allowed: false as const, used: limit, remaining: 0 }
  const periodStart = getMembershipPeriodStart()
  const [reservation] = await db
    .insert(membershipUsage)
    .values({ userId, periodStart, metric, usageCount: 1 })
    .onConflictDoUpdate({
      target: [membershipUsage.userId, membershipUsage.periodStart, membershipUsage.metric],
      set: {
        usageCount: sql`${membershipUsage.usageCount} + 1`,
        updatedAt: new Date(),
      },
      setWhere: lt(membershipUsage.usageCount, limit),
    })
    .returning({ usageCount: membershipUsage.usageCount })

  if (!reservation) return { allowed: false as const, used: limit, remaining: 0 }
  return { allowed: true as const, used: reservation.usageCount, remaining: Math.max(0, limit - reservation.usageCount) }
}

export async function releaseMonthlyUsage(userId: string, metric: MembershipMetric) {
  const periodStart = getMembershipPeriodStart()
  await db
    .update(membershipUsage)
    .set({
      usageCount: sql`GREATEST(${membershipUsage.usageCount} - 1, 0)`,
      updatedAt: new Date(),
    })
    .where(and(
      eq(membershipUsage.userId, userId),
      eq(membershipUsage.periodStart, periodStart),
      eq(membershipUsage.metric, metric),
      gt(membershipUsage.usageCount, 0),
    ))
}

export function getFeatureUpgradeMessage(planCode: PlanCode, feature: string) {
  return `${feature} is not included with your ${planCode} membership. Choose GO, PRO, or PREMIUM from the Membership dashboard to upgrade.`
}

export function getUsageLimitMessage(planCode: PlanCode, feature: string, limit: number) {
  return `You have reached the ${planCode} monthly limit of ${limit} ${feature}. Choose a higher plan from the Membership dashboard to continue.`
}
