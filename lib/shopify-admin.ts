import 'server-only'

import { deleteTokenCacheEntry, getToken, startAuthorization, UserAuthorizationRequiredError } from '@vercel/connect'

const connectorUid = 'shopify/shopify-admin-operations'
export const shopifyScopes = ['read_products', 'write_products', 'read_inventory', 'write_inventory', 'read_orders', 'write_orders', 'read_locations']
const apiVersion = '2026-04'

type ShopifyGraphqlResponse<T> = { data?: T; errors?: Array<{ message?: string }> }

export class ShopifyAdminError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
    this.name = 'ShopifyAdminError'
  }
}

export function getShopDomain() {
  const configuredDomain = process.env.SHOPIFY_STORE_DOMAIN ?? process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN
  const domain = configuredDomain?.trim().replace(/^https?:\/\//i, '').split('/')[0]?.toLowerCase()
  if (!domain || !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) {
    throw new ShopifyAdminError('The Shopify store domain is not configured correctly.')
  }
  return domain
}

function getApplicationOrigin(requestOrigin: string) {
  if (process.env.NODE_ENV !== 'production' && process.env.V0_RUNTIME_URL) {
    return new URL(process.env.V0_RUNTIME_URL).origin
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return new URL(requestOrigin).origin
}

function getTokenParams(userId: string) {
  return { subject: { type: 'user' as const, id: userId }, scopes: shopifyScopes }
}

export async function startShopifyAuthorization(userId: string, requestOrigin: string) {
  const authorization = await startAuthorization(connectorUid, getTokenParams(userId), {
    callbackUrl: getApplicationOrigin(requestOrigin),
  })
  return authorization.url
}

export async function getShopifyAdminToken(userId: string) {
  return getToken(connectorUid, getTokenParams(userId))
}

export function clearShopifyTokenCache(userId: string) {
  deleteTokenCacheEntry(connectorUid, getTokenParams(userId))
}

export async function shopifyAdminGraphql<T>(token: string, query: string, variables?: Record<string, unknown>) {
  const response = await fetch(`https://${getShopDomain()}/admin/api/${apiVersion}/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': token,
    },
    body: JSON.stringify({ query, variables }),
    cache: 'no-store',
  })

  if (response.status === 401) throw new ShopifyAdminError('Shopify authorization expired. Reconnect the store to continue.', 401)
  if (!response.ok) throw new ShopifyAdminError('Shopify could not complete the request. Check the store permissions and try again.', response.status)

  const result = await response.json() as ShopifyGraphqlResponse<T>
  if (result.errors?.length || !result.data) {
    throw new ShopifyAdminError('Shopify could not complete the request. Check the requested access scopes and try again.')
  }
  return result.data
}

export function isShopifyAuthorizationRequired(error: unknown) {
  return error instanceof UserAuthorizationRequiredError
}
