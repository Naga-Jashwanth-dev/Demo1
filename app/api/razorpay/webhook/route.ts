import { NextResponse } from 'next/server'
import { getRazorpaySubscription, verifyRazorpayWebhookSignature } from '@/lib/razorpay'
import { syncRazorpaySubscription } from '@/lib/razorpay-membership'

export const dynamic = 'force-dynamic'

const subscriptionEvents = new Set([
  'subscription.activated',
  'subscription.charged',
  'subscription.cancelled',
  'subscription.completed',
  'subscription.halted',
  'subscription.paused',
  'subscription.resumed',
  'subscription.updated',
])

type RazorpayWebhookPayload = {
  event?: string
  payload?: {
    subscription?: {
      entity?: { id?: string }
    }
  }
}

export async function POST(request: Request) {
  const signature = request.headers.get('x-razorpay-signature')
  if (!signature) return NextResponse.json({ error: 'Razorpay signature is required.' }, { status: 400 })

  const rawBody = await request.text()
  if (rawBody.length > 1_000_000) return NextResponse.json({ error: 'Webhook payload is too large.' }, { status: 413 })

  try {
    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: 'Razorpay signature verification failed.' }, { status: 400 })
    }
  } catch {
    return NextResponse.json({ error: 'Razorpay webhook signing is not configured.' }, { status: 503 })
  }

  let event: RazorpayWebhookPayload
  try {
    event = JSON.parse(rawBody) as RazorpayWebhookPayload
  } catch {
    return NextResponse.json({ error: 'Webhook payload is invalid.' }, { status: 400 })
  }

  if (!event.event || !subscriptionEvents.has(event.event)) {
    return NextResponse.json({ received: true })
  }

  const subscriptionId = event.payload?.subscription?.entity?.id
  if (!subscriptionId) return NextResponse.json({ error: 'Subscription ID is missing.' }, { status: 400 })

  try {
    const subscription = await getRazorpaySubscription(subscriptionId)
    await syncRazorpaySubscription(subscription)
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Razorpay subscription webhook could not be synchronized:', error)
    return NextResponse.json({ error: 'Razorpay webhook processing failed.' }, { status: 500 })
  }
}
