import type { MembershipPlanView, PaidBillingInterval } from '@/lib/membership-types'

const billingCyclesPerYear: Record<PaidBillingInterval, number> = {
  monthly: 12,
  quarterly: 4,
  yearly: 1,
}

const maxUpiAutopayMandateYears = 10

export function getMembershipSubscriptionTotalCount(interval: PaidBillingInterval) {
  return billingCyclesPerYear[interval] * maxUpiAutopayMandateYears
}

export function getMembershipIntervalPrice(
  plan: Pick<MembershipPlanView, 'monthlyPrice' | 'yearlyPrice'>,
  interval: PaidBillingInterval,
) {
  if (interval === 'monthly') return plan.monthlyPrice
  if (interval === 'yearly') return plan.yearlyPrice
  return plan.monthlyPrice === null ? null : Math.round(plan.monthlyPrice * 300) / 100
}
