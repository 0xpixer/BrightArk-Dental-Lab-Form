import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { getUploadStoreToken } from '@/lib/uploads/storeToken'
import { salesAssetUploadOptions } from '@/lib/salesAssets/storage'

// This route only handles the TOKEN HANDSHAKE (tiny JSON payloads).
// The actual file bytes travel directly from the browser to Vercel Blob
// using the token — they NEVER pass through this function.
// Result: no 413, no CORS, works for files up to 500MB.
export async function POST(request: Request): Promise<NextResponse> {
  let body: HandleUploadBody

  try {
    body = (await request.json()) as HandleUploadBody
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  try {
    const jsonResponse = await handleUpload({
      token: getUploadStoreToken(body),
      body,
      request,

      onBeforeGenerateToken: async (pathname) => {
        const session = await auth()
        if (!session?.user) throw new Error('Please sign in before uploading files.')
        if (pathname.startsWith('sidebar-banners/')) {
          if (!['admin', 'superadmin'].includes(session.user.role)) {
            throw new Error('Only administrators can upload sidebar banners.')
          }
          return {
            allowedContentTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'video/mp4'],
            maximumSizeInBytes: pathname.toLowerCase().endsWith('.mp4') ? 50 * 1024 * 1024 : 10 * 1024 * 1024,
            addRandomSuffix: false,
          }
        }
        // Checked before the catch-all below, which would otherwise let any signed-in user write here.
        if (pathname.startsWith('sales-assets/')) return salesAssetUploadOptions(session.user.role)
        if (pathname.startsWith('academy/')) {
          if (!['admin', 'superadmin'].includes(session.user.role)) {
            throw new Error('Only administrators can upload Academy media.')
          }
          return {
            allowedContentTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'video/mp4'],
            maximumSizeInBytes: pathname.toLowerCase().endsWith('.mp4') ? 100 * 1024 * 1024 : 15 * 1024 * 1024,
            addRandomSuffix: true,
          }
        }
        if (pathname.startsWith('finance-invoices/')) {
          if (!['admin', 'superadmin'].includes(session.user.role)) {
            throw new Error('Only administrators can upload invoices.')
          }
          return {
            allowedContentTypes: ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
            maximumSizeInBytes: 20 * 1024 * 1024,
            addRandomSuffix: true,
          }
        }
        if (pathname.startsWith('crm-contracts/')) {
          if (!['superadmin', 'sales_director', 'sales'].includes(session.user.role)) {
            throw new Error('Only sales can upload contracts.')
          }
          return {
            allowedContentTypes: ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
            maximumSizeInBytes: 20 * 1024 * 1024,
            addRandomSuffix: true,
          }
        }
        if (pathname.startsWith('clinic-listings/')) {
          if (!['admin', 'superadmin', 'sales', 'sales_director'].includes(session.user.role)) {
            throw new Error('Only staff can upload clinic photos.')
          }
          // Public store: these images are shown on thebrightark.com.
          return {
            allowedContentTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
            maximumSizeInBytes: 8 * 1024 * 1024,
            addRandomSuffix: true,
          }
        }
        if (pathname.startsWith('crm-avatars/')) {
          if (!['superadmin', 'sales_director', 'sales'].includes(session.user.role)) {
            throw new Error('Only sales can upload doctor photos.')
          }
          return {
            allowedContentTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
            maximumSizeInBytes: 5 * 1024 * 1024,
            addRandomSuffix: true,
          }
        }
        if (pathname.split('/').includes('messages')) {
          return {
            allowedContentTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
            maximumSizeInBytes: 15 * 1024 * 1024,
            addRandomSuffix: false,
          }
        }

        return {
          // Accept photos, PDFs, compressed case packages, and binary scan files.
          allowedContentTypes: [
            'image/jpeg',
            'image/jpg',
            'image/png',
            'image/webp',
            'application/pdf',
            'application/zip',
            'application/x-zip-compressed',
            'application/x-rar-compressed',
            'application/vnd.rar',
            'application/x-7z-compressed',
            'application/gzip',
            'application/x-gzip',
            'application/x-tar',
            'application/octet-stream', // .stl .obj .ply
            'model/stl',
            'model/obj',
            'model/ply',
            'application/ply',
            'application/x-tgif',
            'application/sla',
            'application/vnd.ms-pki.stl',
            'application/dicom',
          ],
          maximumSizeInBytes: 500 * 1024 * 1024, // 500 MB
          addRandomSuffix: false,                 // keep our organised folder path
        }
      },

      onUploadCompleted: async ({ blob }) => {
        // Vercel Blob calls this webhook once the upload finishes.
        // You can update the DB here in the future if needed.
        console.log('Upload completed:', blob.url)
      },
    })

    return NextResponse.json(jsonResponse)
  } catch (error) {
    console.error('handleUpload error:', error)
    return NextResponse.json(
      { error: (error as Error).message ?? 'Upload failed' },
      { status: 400 }
    )
  }
}
