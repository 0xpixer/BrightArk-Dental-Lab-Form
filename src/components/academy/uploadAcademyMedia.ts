import { upload } from '@vercel/blob/client'

const LIMITS = { image: 15 * 1024 * 1024, video: 100 * 1024 * 1024 }
const TYPES = { image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], video: ['video/mp4'] }

/** Uploads an Academy image or MP4 straight to Vercel Blob (admins only, see /api/upload) and returns its URL. */
export async function uploadAcademyMedia(file: File, kind: 'image' | 'video'): Promise<string> {
  if (!TYPES[kind].includes(file.type)) throw new Error(kind === 'image' ? 'Choose a JPG, PNG, WebP or GIF image.' : 'Choose an MP4 video.')
  if (file.size > LIMITS[kind]) throw new Error(`${kind === 'image' ? 'Images' : 'Videos'} must be under ${LIMITS[kind] / 1024 / 1024} MB.`)
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const blob = await upload(`academy/${safeName}`, file, { access: 'public', handleUploadUrl: '/api/upload', contentType: file.type })
  return blob.url
}
