import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { generatedApps } from '@/lib/db/schema'
import { getGeneratedAppPreviewOrigin, getPublicGeneratedAppDestination } from '@/lib/public-generated-app'
import { productionPortfolioOrigin } from '@/lib/portfolio-origin'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ appId: string }> }

export default async function PublicGeneratedAppPage({ params }: Props) {
  const { appId } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i.test(appId)) notFound()

  const [app] = await db.select({ title: generatedApps.title, status: generatedApps.status, v0ChatId: generatedApps.v0ChatId, deploymentUrl: generatedApps.deploymentUrl })
    .from(generatedApps)
    .where(eq(generatedApps.id, appId))
    .limit(1)
  if (app?.status !== 'ready') notFound()

  const destination = getPublicGeneratedAppDestination(app.deploymentUrl)
  if (destination) redirect(destination)

  const requestHost = (await headers()).get('host')?.split(':')[0].toLowerCase()
  const canonicalHost = new URL(productionPortfolioOrigin).hostname
  const previewOrigin = getGeneratedAppPreviewOrigin()

  if (requestHost !== canonicalHost || !previewOrigin || !app.v0ChatId) {
    return <main className="generated-app-share-page"><p className="generated-app-share-notice" role="status">This public preview is available on www.infinitycoders-ai.cv after the production app is deployed.</p></main>
  }

  return <main className="generated-app-share-page">
    <iframe
      src={`${previewOrigin}/api/v0-preview/${encodeURIComponent(appId)}`}
      title={`${app.title} app preview`}
      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      referrerPolicy="strict-origin-when-cross-origin"
    />
  </main>
}
