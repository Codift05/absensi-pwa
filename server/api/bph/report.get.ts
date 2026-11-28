import { requireBph } from '~~/server/utils/auth'
import { resolvePeriod } from '~~/server/utils/stats'
import { buildReportCached } from '~~/server/utils/report'

/** Pratinjau Laporan Observasi & Rekomendasi Paguyuban dalam bentuk JSON. */
export default defineEventHandler(async (event) => {
  await requireBph(event)
  const period = resolvePeriod(getQuery(event).quarter as string | undefined)
  return await buildReportCached(period)
})
