import { upload } from '@vercel/blob/client'
import type { SalesAssetFile } from '@/lib/db/schema'

const MAX_BYTES = 500 * 1024 * 1024

/** Uploads a Sales Assets file straight to Vercel Blob (admins only, see /api/upload). */
export async function uploadSalesAsset(file: File, access: SalesAssetFile['access'], onProgress?: (percent: number) => void): Promise<SalesAssetFile> {
  if (file.size > MAX_BYTES) throw new Error('Files must be under 500 MB.')
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'file'
  const contentType = file.type || 'application/octet-stream'
  const blob = await upload(`sales-assets/${safeName}`, file, {
    access,
    handleUploadUrl: '/api/upload',
    contentType,
    multipart: file.size > 20 * 1024 * 1024,
    onUploadProgress: onProgress ? ({ percentage }) => onProgress(Math.round(percentage)) : undefined,
  })
  return { pathname: blob.pathname, url: blob.url, name: file.name, size: file.size, contentType, access }
}
