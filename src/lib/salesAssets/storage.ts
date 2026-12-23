import { del, get } from '@vercel/blob'
import type { SalesAssetFile } from '@/lib/db/schema'
import { canManageSalesAssets } from './salesAssets'

/**
 * Where Sales Assets files live. With SALES_ASSETS_READ_WRITE_TOKEN set (a private Vercel Blob store) files are
 * private and readable only through /api/sales-assets/files. Without it they go to the main store as public blobs
 * with a random suffix; the download route still checks the role and the page never shows the Blob URL.
 */
export function salesAssetUploadAccess(environment: { SALES_ASSETS_READ_WRITE_TOKEN?: string } = { SALES_ASSETS_READ_WRITE_TOKEN: process.env.SALES_ASSETS_READ_WRITE_TOKEN }): 'private' | 'public' {
  return environment.SALES_ASSETS_READ_WRITE_TOKEN ? 'private' : 'public'
}

function tokenFor(access: SalesAssetFile['access']) {
  return access === 'private' ? process.env.SALES_ASSETS_READ_WRITE_TOKEN : (process.env.BLOB_READ_WRITE_TOKEN || process.env.UPLOADS_READ_WRITE_TOKEN)
}

export const SALES_ASSET_MAX_BYTES = 500 * 1024 * 1024

/** /api/upload options for a sales-assets/ path: admins only. */
export function salesAssetUploadOptions(role: unknown) {
  if (!canManageSalesAssets(role)) throw new Error('Only administrators can upload Sales Assets.')
  return {
    allowedContentTypes: [
      'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'video/mp4', 'video/quicktime', 'audio/mpeg',
      'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv', 'text/plain', 'application/zip', 'application/x-zip-compressed', 'application/postscript',
      'application/illustrator', 'application/octet-stream',
    ],
    maximumSizeInBytes: SALES_ASSET_MAX_BYTES,
    addRandomSuffix: true,
  }
}

export async function readSalesAssetFile(file: SalesAssetFile) {
  return get(file.access === 'private' ? file.pathname : file.url, { access: file.access, token: tokenFor(file.access) })
}

/** Removes files that an entry no longer uses. Failures are logged, never thrown: the row change already happened. */
export async function deleteSalesAssetFiles(files: Array<SalesAssetFile | null | undefined>) {
  for (const file of files) {
    if (!file) continue
    try {
      await del(file.url, { token: tokenFor(file.access) })
    } catch (error) {
      console.error('Sales Assets: could not delete blob', file.pathname, error)
    }
  }
}
