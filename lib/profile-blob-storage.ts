import 'server-only'
import { del, get } from '@vercel/blob'

const legacyStoreId = process.env.PROFILE_BLOB_STORE_ID?.trim()

export async function getPrivateProfileBlob(pathname: string, ifNoneMatch?: string | null) {
  const options = { access: 'private' as const, ifNoneMatch: ifNoneMatch ?? undefined }

  try {
    const result = await get(pathname, options)
    if (result || !legacyStoreId) return result
  } catch (error) {
    if (!legacyStoreId) throw error
  }

  return get(pathname, { ...options, storeId: legacyStoreId })
}

export async function deleteProfileBlob(pathname: string) {
  await del(pathname)
  if (legacyStoreId) await del(pathname, { storeId: legacyStoreId }).catch(() => undefined)
}
