import { eq } from 'drizzle-orm'
import { notFound, redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { generatedApps } from '@/lib/db/schema'
import { getPublicGeneratedAppDestination } from '@/lib/public-generated-app'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ appId: string }> }

export default async function PublicGeneratedAppPage({ params }: Props) {
  const { appId } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(appId)) notFound()

  const [app] = await db.select({ status: generatedApps.status, deploymentUrl: generatedApps.deploymentUrl })
    .from(generatedApps)
    .where(eq(generatedApps.id, appId))
    .limit(1)
  if (app?.status !== 'ready') notFound()

  const destination = getPublicGeneratedAppDestination(app.deploymentUrl)
  if (!destination) notFound()
  redirect(destination)
}
