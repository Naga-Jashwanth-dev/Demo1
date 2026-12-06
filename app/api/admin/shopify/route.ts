import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentAccount } from '@/lib/auth/admin'
import { canAccessAdmin } from '@/lib/auth/admin-policy'
import {
  clearShopifyTokenCache,
  getShopifyAdminToken,
  getShopDomain,
  isShopifyAuthorizationRequired,
  shopifyAdminGraphql,
  ShopifyAdminError,
  startShopifyAuthorization,
} from '@/lib/shopify-admin'

export const dynamic = 'force-dynamic'

const productId = z.string().regex(/^gid:\/\/shopify\/Product\/\d+$/)
const inventoryItemId = z.string().regex(/^gid:\/\/shopify\/InventoryItem\/\d+$/)
const locationId = z.string().regex(/^gid:\/\/shopify\/Location\/\d+$/)
const orderId = z.string().regex(/^gid:\/\/shopify\/Order\/\d+$/)
const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('productCreate'), title: z.string().trim().min(1).max(255) }).strict(),
  z.object({ action: z.literal('productUpdate'), id: productId, title: z.string().trim().min(1).max(255), status: z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']) }).strict(),
  z.object({ action: z.literal('inventorySet'), inventoryItemId, locationId, quantity: z.number().int().min(0).max(1_000_000), changeFromQuantity: z.number().int().min(0).max(1_000_000) }).strict(),
  z.object({ action: z.literal('orderCancel'), id: orderId }).strict(),
])

const dashboardQuery = `query ShopifyAdminDashboard {
  shop { name }
  products(first: 80, sortKey: UPDATED_AT, reverse: true) {
    nodes {
      id
      title
      status
      totalInventory
      featuredImage { url altText }
      variants(first: 10) {
        nodes {
          id
          title
          inventoryQuantity
          inventoryItem {
            id
            tracked
            inventoryLevels(first: 10) {
              nodes {
                location { id name }
                quantities(names: ["available"]) { name quantity }
              }
            }
          }
        }
      }
    }
  }
  orders(first: 50, sortKey: CREATED_AT, reverse: true) {
    nodes {
      id
      name
      createdAt
      cancelledAt
      displayFinancialStatus
      displayFulfillmentStatus
      totalPriceSet { shopMoney { amount currencyCode } }
    }
  }
}`

function isSameOriginRequest(request: Request) {
  const origin = request.headers.get('origin')
  if (origin) return origin === new URL(request.url).origin
  return request.headers.get('sec-fetch-site') !== 'cross-site'
}

async function requireAdmin() {
  const current = await getCurrentAccount()
  if (!current.authenticated) return { response: NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 }) }
  if (!canAccessAdmin(current.account)) return { response: NextResponse.json({ error: 'Administrator access required.' }, { status: 403 }) }
  return { account: current.account }
}

async function getConnectedToken(userId: string) {
  try {
    return { token: await getShopifyAdminToken(userId) } as const
  } catch (error) {
    if (isShopifyAuthorizationRequired(error)) return { needsAuthorization: true } as const
    throw error
  }
}

export async function GET(request: Request) {
  const access = await requireAdmin()
  if ('response' in access) return access.response

  const connect = new URL(request.url).searchParams.get('connect') === '1'
  if (connect && !isSameOriginRequest(request)) return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })
  if (connect) {
    try {
      const authorizationUrl = await startShopifyAuthorization(access.account.id, new URL(request.url).origin)
      return NextResponse.json({ authorizationUrl })
    } catch {
      return NextResponse.json({ error: 'Shopify authorization could not be started. Check the Vercel Connect setup and try again.' }, { status: 503 })
    }
  }

  try {
    const connection = await getConnectedToken(access.account.id)
    if ('needsAuthorization' in connection) return NextResponse.json({ connected: false })

    const data = await shopifyAdminGraphql<{
      shop: { name: string }
      products: { nodes: Array<{
        id: string
        title: string
        status: string
        totalInventory: number | null
        featuredImage: { url: string; altText: string | null } | null
        variants: { nodes: Array<{
          id: string
          title: string
          inventoryQuantity: number | null
          inventoryItem: { id: string; tracked: boolean; inventoryLevels: { nodes: Array<{
            location: { id: string; name: string }
            quantities: Array<{ name: string; quantity: number }>
          }> } } | null
        }> }
      }> }
      orders: { nodes: Array<{
        id: string
        name: string
        createdAt: string
        cancelledAt: string | null
        displayFinancialStatus: string | null
        displayFulfillmentStatus: string | null
        totalPriceSet: { shopMoney: { amount: string; currencyCode: string } }
      }> }
    }>(connection.token, dashboardQuery)

    return NextResponse.json({ connected: true, shop: data.shop.name, shopDomain: getShopDomain(), products: data.products.nodes, orders: data.orders.nodes })
  } catch (error) {
    if (error instanceof ShopifyAdminError && error.status === 401) {
      clearShopifyTokenCache(access.account.id)
      return NextResponse.json({ connected: false, error: 'Shopify authorization expired. Reconnect the store to continue.' })
    }
    return NextResponse.json({ error: error instanceof ShopifyAdminError ? error.message : 'Shopify data could not be loaded. Please try again.' }, { status: error instanceof ShopifyAdminError ? error.status ?? 502 : 502 })
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: 'Request origin is not allowed.' }, { status: 403 })
  const access = await requireAdmin()
  if ('response' in access) return access.response

  const body: unknown = await request.json().catch(() => null)
  const parsed = actionSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Enter valid Shopify operation details.' }, { status: 400 })

  try {
    const connection = await getConnectedToken(access.account.id)
    if ('needsAuthorization' in connection) return NextResponse.json({ error: 'Connect Shopify before making changes.' }, { status: 409 })

    const action = parsed.data
    let data: Record<string, unknown>

    if (action.action === 'productCreate') {
      data = await shopifyAdminGraphql(connection.token, `mutation CreateProduct($product: ProductCreateInput!) {
        productCreate(product: $product) { product { id title status } userErrors { field message } }
      }`, { product: { title: action.title, status: 'DRAFT' } })
    } else if (action.action === 'productUpdate') {
      data = await shopifyAdminGraphql(connection.token, `mutation UpdateProduct($product: ProductUpdateInput!) {
        productUpdate(product: $product) { product { id title status } userErrors { field message } }
      }`, { product: { id: action.id, title: action.title, status: action.status } })
    } else if (action.action === 'inventorySet') {
      data = await shopifyAdminGraphql(connection.token, `mutation SetInventory($input: InventorySetQuantitiesInput!, $idempotencyKey: String!) {
        inventorySetQuantities(input: $input) @idempotent(key: $idempotencyKey) {
          inventoryAdjustmentGroup { changes { name delta quantityAfterChange } }
          userErrors { field message code }
        }
      }`, {
        input: {
          name: 'available',
          reason: 'correction',
          referenceDocumentUri: 'https://admin.shopify.com/',
          quantities: [{ inventoryItemId: action.inventoryItemId, locationId: action.locationId, quantity: action.quantity, changeFromQuantity: action.changeFromQuantity }],
        },
        idempotencyKey: randomUUID(),
      })
    } else {
      data = await shopifyAdminGraphql(connection.token, `mutation CancelOrder($orderId: ID!, $notifyCustomer: Boolean!, $refundMethod: OrderCancelRefundMethodInput!, $restock: Boolean!, $reason: OrderCancelReason!) {
        orderCancel(orderId: $orderId, notifyCustomer: $notifyCustomer, refundMethod: $refundMethod, restock: $restock, reason: $reason) {
          job { id done }
          orderCancelUserErrors { field message code }
        }
      }`, {
        orderId: action.id,
        notifyCustomer: true,
        refundMethod: { originalPaymentMethodsRefund: false },
        restock: true,
        reason: 'STAFF',
      })
    }

    const payload = Object.values(data)[0] as { userErrors?: Array<{ message: string }>; orderCancelUserErrors?: Array<{ message: string }> } | undefined
    const errors = payload?.userErrors ?? payload?.orderCancelUserErrors ?? []
    if (errors.length) return NextResponse.json({ error: errors[0].message || 'Shopify rejected this change.' }, { status: 422 })
    return NextResponse.json({ success: true, data })
  } catch (error) {
    if (error instanceof ShopifyAdminError && error.status === 401) {
      clearShopifyTokenCache(access.account.id)
      return NextResponse.json({ error: 'Shopify authorization expired. Reconnect the store to continue.' }, { status: 401 })
    }
    return NextResponse.json({ error: error instanceof ShopifyAdminError ? error.message : 'Shopify could not complete this operation. Please try again.' }, { status: error instanceof ShopifyAdminError ? error.status ?? 502 : 502 })
  }
}
