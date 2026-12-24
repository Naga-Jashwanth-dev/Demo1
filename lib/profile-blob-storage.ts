import 'server-only'
import { del, get, head, put } from '@vercel/blob'

const profileBlobStoreId = process.env.PROFILE_BLOB_STORE_ID?.trim()

function profileBlobStoreOptions() {
  return profileBlobStoreId ? { storeId: profileBlobStoreId } : {}
}

export async function putPublicProfileBlob(pathname: string, file: Blob, contentType = file.type) {
  return put(pathname, file, {
    access: 'public',
    addRandomSuffix: false,
    contentType,
    ...profileBlobStoreOptions(),
  })
}

export async function headPublicProfileBlob(pathnameOrUrl: string) {
  return head(pathnameOrUrl, profileBlobStoreOptions())
}

export async function putPrivateProfileBlob(pathname: string, file: Blob, contentType = file.type) {
  return put(pathname, file, {
    access: 'private',
    addRandomSuffix: false,
    contentType,
    ...(profileBlobStoreId ? { storeId: profileBlobStoreId } : {}),
  })
}

export async function getPrivateProfileBlob(pathname: string, ifNoneMatch?: string | null) {
  const options = { access: 'private' as const, ifNoneMatch: ifNoneMatch ?? undefined }

  if (profileBlobStoreId) {
    try {
      const result = await get(pathname, { ...options, storeId: profileBlobStoreId })
      if (result) return result
    } catch {
      // Fall through to the default store for paths created before store routing was configured.
    }
  }

  return get(pathname, options)
}

export async function deleteProfileBlob(pathname: string) {
  if (profileBlobStoreId) {
    await del(pathname, { storeId: profileBlobStoreId }).catch(() => undefined)
    await del(pathname).catch(() => undefined)
    return
  }
  await del(pathname)
}
