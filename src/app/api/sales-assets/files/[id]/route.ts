import { auth } from '@/auth'
import { routeId } from '@/lib/salesAssets/api'
import { resolveSalesAssetFile, salesAssetDownloadHeaders } from '@/lib/salesAssets/salesAssets'
import { loadSalesAssetEntry } from '@/lib/salesAssets/server'
import { readSalesAssetFile } from '@/lib/salesAssets/storage'

export const dynamic = 'force-dynamic'

/**
 * The only way to read a Sales Assets file: checks the signed-in role on every request and streams the blob,
 * so the storage URL never reaches the browser. Doctors and clinic staff get 404, as for a missing file.
 */
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const session = await auth()
  if (!session?.user) return new Response('Unauthorized', { status: 401 })
  const id = routeId(params.id)
  const entry = id ? await loadSalesAssetEntry(id) : null
  const url = new URL(request.url)
  const slot = url.searchParams.get('slot') === 'secondary' ? 'secondary' : 'primary'
  const file = entry ? resolveSalesAssetFile(session.user.role, entry, slot) : null
  if (!file) return new Response('Not found', { status: 404 })

  const result = await readSalesAssetFile(file).catch((error) => {
    console.error('Sales Assets: could not read blob', file.pathname, error)
    return null
  })
  if (!result || result.statusCode !== 200) return new Response('File unavailable', { status: 502 })
  return new Response(result.stream, { headers: salesAssetDownloadHeaders(file, url.searchParams.get('download') === '1') })
}
