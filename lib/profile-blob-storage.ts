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

export async function putPortfolioCertificateBlob(pathname: string, file: Blob, contentType = file.type) {
  try {
    return await putPublicProfileBlob(pathname, file, contentType)
  } catch (error) {
    // A Blob store's access mode is fixed at creation and cannot be read from the SDK,
    // so retry against private access when the connected store rejects public uploads.
    console.error('Public certificate upload failed, trying private access:', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message.slice(0, 200) : undefined,
    })
    return putPrivateProfileBlob(pathname, file, contentType)
  }
}

export async function putPortfolioProjectBlob(pathname: string, file: Blob, contentType = file.type) {
  return putPortfolioCertificateBlob(pathname, file, contentType)
}

export async function getPortfolioProjectBlob(pathname: string, ifNoneMatch?: string | null) {
  return getPortfolioCertificateBlob(pathname, ifNoneMatch)
}

export async function getPortfolioCertificateBlob(pathname: string, ifNoneMatch?: string | null) {
  try {
    return await get(pathname, { access: 'public', ifNoneMatch: ifNoneMatch ?? undefined })
  } catch {
    // Stores with private access reject public reads, so fall back to the private store.
    return getPrivateProfileBlob(pathname, ifNoneMatch)
  }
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
