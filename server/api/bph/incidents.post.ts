import { useDb, schema } from '~~/server/database'
import { requireBph } from '~~/server/utils/auth'

/* Buku catatan kronologi dugaan pelanggaran / insiden
   (Bagian 4 Laporan Observasi Yayasan) - terpisah dari penilaian keaktifan. */
export default defineEventHandler(async (event) => {
  const session = await requireBph(event)
  const body = await readBody<{
    userId?: string; incidentDate?: string; location?: string
    chronology?: string; evidenceNotes?: string; isCounseled?: boolean
  }>(event)

  const userId = String(body?.userId ?? '').trim()
  const incidentDate = String(body?.incidentDate ?? '').trim()
  const chronology = String(body?.chronology ?? '').trim()

  if (!userId) throw createError({ statusCode: 400, statusMessage: 'Beswan wajib dipilih.' })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(incidentDate)) {
    throw createError({ statusCode: 400, statusMessage: 'Tanggal kejadian tidak valid.' })
  }
  if (chronology.length < 20) {
    throw createError({ statusCode: 400, statusMessage: 'Kronologi minimal 20 karakter.' })
  }

  const db = useDb()
  const [row] = await db.insert(schema.incidentReports).values({
    userId,
    incidentDate,
    location: String(body?.location ?? '').trim() || null,
    chronology,
    evidenceNotes: String(body?.evidenceNotes ?? '').trim() || null,
    isCounseled: body?.isCounseled === true,
    reportedBy: session.sub,
  }).returning()

  return { ok: true, incident: row }
})
