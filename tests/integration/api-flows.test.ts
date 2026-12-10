import { strFromU8, unzipSync } from 'fflate'
import { eq, inArray } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApiTestClient } from './harness'
import { hashPassword } from '~~/server/utils/auth'
import { buildQrPayload, generateTotp } from '~~/server/utils/totp'
import { todayWita } from '~~/server/utils/time'
import { MAX_LEAVE_QUOTA } from '~~/server/utils/points'

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

describe('API Integration Tests (isolated Neon test-suite branch)', () => {
  const runId = Date.now().toString(36)
  const createdUserIds: string[] = []
  const createdEventIds: string[] = []

  let dbMod: typeof import('~~/server/database')
  let createSessionClient: Awaited<ReturnType<typeof createApiTestClient>>['createSessionClient']

  let bphNoReg = ''
  let beswan1NoReg = ''
  let beswan2NoReg = ''
  let beswanQuotaNoReg = ''
  const testPass = 'TestPass!2026'

  let bphUserId = ''
  let beswan1Id = ''
  let beswan2Id = ''
  let beswanQuotaId = ''

  beforeAll(async () => {
    const clientFactory = await createApiTestClient()
    createSessionClient = clientFactory.createSessionClient
    dbMod = await import('~~/server/database')
    const db = dbMod.useDb()
    const pwHash = await hashPassword(testPass)

    bphNoReg = `TBPH_${runId}`
    beswan1NoReg = `TB1_${runId}`
    beswan2NoReg = `TB2_${runId}`
    beswanQuotaNoReg = `TBQ_${runId}`

    const insertedUsers = await db.insert(dbMod.schema.users).values([
      {
        noReg: bphNoReg,
        fullName: `Test BPH ${runId}`,
        role: 'BPH',
        isSuperAdmin: true,
        canManageOrg: true,
        studyGroup: 'REGULER',
        memberStatus: 'PENGURUS',
        passwordHash: pwHash,
      },
      {
        noReg: beswan1NoReg,
        fullName: `Test Beswan 1 ${runId}`,
        role: 'BESWAN',
        studyGroup: 'REGULER',
        memberStatus: 'PENGURUS',
        passwordHash: pwHash,
      },
      {
        noReg: beswan2NoReg,
        fullName: `Test Beswan 2 ${runId}`,
        role: 'BESWAN',
        studyGroup: 'KOAS_PROFESI',
        memberStatus: 'MAGANG',
        passwordHash: pwHash,
      },
      {
        noReg: beswanQuotaNoReg,
        fullName: `Test Beswan Quota ${runId}`,
        role: 'BESWAN',
        studyGroup: 'REGULER',
        memberStatus: 'MAGANG',
        passwordHash: pwHash,
      },
    ]).returning({ id: dbMod.schema.users.id, noReg: dbMod.schema.users.noReg })

    for (const u of insertedUsers) {
      createdUserIds.push(u.id)
      if (u.noReg === bphNoReg) bphUserId = u.id
      if (u.noReg === beswan1NoReg) beswan1Id = u.id
      if (u.noReg === beswan2NoReg) beswan2Id = u.id
      if (u.noReg === beswanQuotaNoReg) beswanQuotaId = u.id
    }
  })

  afterAll(async () => {
    if (!dbMod) return
    const db = dbMod.useDb()
    if (createdEventIds.length > 0) {
      await db.delete(dbMod.schema.events).where(inArray(dbMod.schema.events.id, createdEventIds))
    }
    if (createdUserIds.length > 0) {
      await db.delete(dbMod.schema.bonusPoints).where(inArray(dbMod.schema.bonusPoints.userId, createdUserIds))
      await db.delete(dbMod.schema.users).where(inArray(dbMod.schema.users.id, createdUserIds))
    }
  })

  it('Auth & RBAC: menolak tanpa sesi (401), password salah (401), dan akses BPH oleh BESWAN (403)', async () => {
    const anon = createSessionClient()
    expect((await anon.json('GET', '/api/auth/me')).status).toBe(401)
    expect((await anon.json('POST', '/api/bph/events', {})).status).toBe(401)

    const badLogin = await anon.json('POST', '/api/auth/login', { noReg: beswan1NoReg, password: 'salah' })
    expect(badLogin.status).toBe(401)

    const beswan = createSessionClient()
    const okLogin = await beswan.json('POST', '/api/auth/login', { noReg: beswan1NoReg, password: testPass })
    expect(okLogin.status).toBe(200)
    expect(beswan.getCookie()).toContain('psk_session=')

    const me = await beswan.json<{ role: string; noReg: string }>('GET', '/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.data.role).toBe('BESWAN')

    const forbidden = await beswan.json('POST', '/api/bph/events', { title: 'Coba' })
    expect(forbidden.status).toBe(403)

    await beswan.json('POST', '/api/auth/logout')
    expect((await beswan.json('GET', '/api/auth/me')).status).toBe(401)
  })

  it('Event lifecycle, Dynamic QR + PIN check-in, anti double-submit (409), dan koreksi presensi BPH', async () => {
    const bph = createSessionClient()
    const b1 = createSessionClient()
    const b2 = createSessionClient()

    await bph.json('POST', '/api/auth/login', { noReg: bphNoReg, password: testPass })
    await b1.json('POST', '/api/auth/login', { noReg: beswan1NoReg, password: testPass })
    await b2.json('POST', '/api/auth/login', { noReg: beswan2NoReg, password: testPass })

    const today = todayWita()
    const createRes = await bph.json<{
      ok: boolean
      event: { id: string; secretKey: string; sessionPin: string; status: string; basePoints: number }
    }>('POST', '/api/bph/events', {
      title: `__TEST_${runId}_Rapat`,
      category: 'PAGUYUBAN_OFF',
      eventDate: today,
      startTime: '23:59',
      openNow: false,
    })

    expect(createRes.status).toBe(200)
    const ev = createRes.data.event
    createdEventIds.push(ev.id)
    expect(ev.status).toBe('UPCOMING')
    expect(ev.basePoints).toBe(15)

    // Sebelum dibuka -> 423
    const validQr = buildQrPayload(ev.id, generateTotp(ev.secretKey))
    const beforeOpen = await b1.json('POST', '/api/beswan/checkin', { mode: 'QR', payload: validQr })
    expect(beforeOpen.status).toBe(423)

    // Buka agenda
    const openRes = await bph.json('PATCH', `/api/bph/events/${ev.id}`, { action: 'OPEN' })
    expect(openRes.status).toBe(200)

    // Token QR palsu -> 400
    const badQr = await b1.json('POST', '/api/beswan/checkin', {
      mode: 'QR',
      payload: buildQrPayload(ev.id, '00000000'),
    })
    expect(badQr.status).toBe(400)

    // Check-in QR valid -> 200 (tepat waktu, startTime 23:59 WITA -> 15 poin)
    const qrRes = await b1.json<{ ok: boolean; points: number; method: string }>('POST', '/api/beswan/checkin', {
      mode: 'QR',
      payload: validQr,
    })
    expect(qrRes.status).toBe(200)
    expect(qrRes.data).toMatchObject({ ok: true, points: 15, method: 'QR' })

    // Double submit -> 409 Conflict
    const dupRes = await b1.json('POST', '/api/beswan/checkin', { mode: 'QR', payload: validQr })
    expect(dupRes.status).toBe(409)

    // PIN salah -> 400; PIN benar -> 200
    expect((await b2.json('POST', '/api/beswan/checkin', { mode: 'PIN', pin: '000000' })).status).toBe(400)
    const pinRes = await b2.json<{ ok: boolean; points: number; method: string }>('POST', '/api/beswan/checkin', {
      mode: 'PIN',
      pin: ev.sessionPin,
    })
    expect(pinRes.status).toBe(200)
    expect(pinRes.data).toMatchObject({ ok: true, points: 15, method: 'PIN' })

    // Koreksi BPH: isIncomplete -> 50% (7.5), lalu emergencyExempt -> 100% (15)
    const db = dbMod.useDb()
    const [att] = await db.select().from(dbMod.schema.attendances)
      .where(eq(dbMod.schema.attendances.eventId, ev.id))
      .limit(1)
    expect(att).toBeDefined()

    const incompleteRes = await bph.json<{ ok: boolean; points: number }>(
      'PATCH',
      `/api/bph/attendance/${att!.id}`,
      { isIncomplete: true },
    )
    expect(incompleteRes.status).toBe(200)
    expect(incompleteRes.data.points).toBe(7.5)

    const exemptRes = await bph.json<{ ok: boolean; points: number }>(
      'PATCH',
      `/api/bph/attendance/${att!.id}`,
      { emergencyExempt: true },
    )
    expect(exemptRes.status).toBe(200)
    expect(exemptRes.data.points).toBe(15)
  })

  it('Izin reguler/darurat, penutupan agenda otomatis (IZIN/ALFA & opsional), dan batas kuota 8', async () => {
    const bph = createSessionClient()
    const b1 = createSessionClient()
    const b2 = createSessionClient()
    const bq = createSessionClient()

    await bph.json('POST', '/api/auth/login', { noReg: bphNoReg, password: testPass })
    await b1.json('POST', '/api/auth/login', { noReg: beswan1NoReg, password: testPass })
    await b2.json('POST', '/api/auth/login', { noReg: beswan2NoReg, password: testPass })
    await bq.json('POST', '/api/auth/login', { noReg: beswanQuotaNoReg, password: testPass })

    const today = todayWita()
    const tomorrow = addDays(today, 1)

    // 1. Agenda besok (untuk izin reguler H-1)
    const evFutureRes = await bph.json<{ event: { id: string } }>('POST', '/api/bph/events', {
      title: `__TEST_${runId}_IzinReguler`,
      category: 'RAPAT_OFF',
      eventDate: tomorrow,
      startTime: '10:00',
      openNow: true,
    })
    const evFutureId = evFutureRes.data.event.id
    createdEventIds.push(evFutureId)

    // Validasi alasan pendek -> 400; reguler tanpa surat -> 400
    expect((await b1.json('POST', '/api/beswan/leaves', {
      eventId: evFutureId,
      leaveType: 'REGULER_H1',
      reason: 'pendek',
      letterUrl: 'https://example.com/surat.pdf',
    })).status).toBe(400)

    expect((await b1.json('POST', '/api/beswan/leaves', {
      eventId: evFutureId,
      leaveType: 'REGULER_H1',
      reason: 'Ada kegiatan akademik di kampus pada jam tersebut',
    })).status).toBe(400)

    // Pengajuan valid + approval BPH
    const leaveRes = await b1.json<{ ok: boolean; id: string }>('POST', '/api/beswan/leaves', {
      eventId: evFutureId,
      leaveType: 'REGULER_H1',
      reason: 'Ada praktikum wajib fakultas yang tidak bisa ditinggalkan',
      letterUrl: 'https://example.com/surat-izin.pdf',
    })
    expect(leaveRes.status).toBe(200)

    const approveRes = await bph.json<{ ok: boolean; approvalStatus: string }>(
      'PATCH',
      `/api/bph/leaves/${leaveRes.data.id}`,
      { action: 'APPROVE', note: 'Disetujui untuk test' },
    )
    expect(approveRes.status).toBe(200)
    expect(approveRes.data.approvalStatus).toBe('APPROVED')

    // Tutup agenda -> b1 tetap tercatat IZIN (0 poin, tidak tertimpa ALFA), user aktif lain jadi ALFA
    const closeRes = await bph.json<{ ok: boolean; status: string; markedIzin: number; markedAlfa: number }>(
      'PATCH',
      `/api/bph/events/${evFutureId}`,
      { action: 'CLOSE' },
    )
    expect(closeRes.status).toBe(200)
    expect(closeRes.data.status).toBe('CLOSED')
    expect(closeRes.data.markedAlfa).toBeGreaterThanOrEqual(1)

    const db = dbMod.useDb()
    const futureAttRows = await db.select().from(dbMod.schema.attendances)
      .where(eq(dbMod.schema.attendances.eventId, evFutureId))
    const b1FutureAtt = futureAttRows.find(r => r.userId === beswan1Id)
    expect(b1FutureAtt?.status).toBe('IZIN')
    expect(Number(b1FutureAtt?.pointsEarned)).toBe(0)

    // 2. Agenda opsional hari ini: saat CLOSE, markedAlfa harus 0; dan izin darurat setelah CLOSE tetap bisa koreksi ALFA -> IZIN
    const evOptRes = await bph.json<{ event: { id: string } }>('POST', '/api/bph/events', {
      title: `__TEST_${runId}_Opsional`,
      category: 'YAYASAN_OPSIONAL',
      eventDate: today,
      startTime: '23:59',
      openNow: true,
    })
    const evOptId = evOptRes.data.event.id
    createdEventIds.push(evOptId)

    const closeOpt = await bph.json<{ markedAlfa: number }>('PATCH', `/api/bph/events/${evOptId}`, { action: 'CLOSE' })
    expect(closeOpt.status).toBe(200)
    expect(closeOpt.data.markedAlfa).toBe(0)

    // 3. Simulasi sinkronisasi ALFA -> IZIN saat BPH approve izin setelah agenda CLOSED
    const evTodayRes = await bph.json<{ event: { id: string } }>('POST', '/api/bph/events', {
      title: `__TEST_${runId}_SyncAlfaIzin`,
      category: 'RAPAT_ON',
      eventDate: today,
      startTime: '23:59',
      openNow: true,
    })
    const evTodayId = evTodayRes.data.event.id
    createdEventIds.push(evTodayId)

    // b2 mengajukan izin darurat hari-H sebelum ditutup (status PENDING)
    const b2Leave = await b2.json<{ id: string }>('POST', '/api/beswan/leaves', {
      eventId: evTodayId,
      leaveType: 'DARURAT_HARI_H',
      reason: 'Kondisi kesehatan mendadak harus istirahat di rumah',
    })
    expect(b2Leave.status).toBe(200)

    // Tutup agenda sebelum izin b2 disetujui -> b2 tercatat ALFA
    await bph.json('PATCH', `/api/bph/events/${evTodayId}`, { action: 'CLOSE' })

    // Setelah BPH approve izin b2 -> baris presensi otomatis terkoreksi ALFA -> IZIN (0 poin)
    const lateApprove = await bph.json('PATCH', `/api/bph/leaves/${b2Leave.data.id}`, { action: 'APPROVE' })
    expect(lateApprove.status).toBe(200)

    const rowsAfter = await db.select().from(dbMod.schema.attendances)
      .where(eq(dbMod.schema.attendances.eventId, evTodayId))
    const b2Att = rowsAfter.find(r => r.userId === beswan2Id)
    expect(b2Att?.status).toBe('IZIN')
    expect(Number(b2Att?.pointsEarned)).toBe(0)

    // 4. Uji batas kuota maksimal 8 izin (MAX_LEAVE_QUOTA)
    const quotaEventIds: string[] = []
    for (let i = 0; i < MAX_LEAVE_QUOTA; i++) {
      const [qEv] = await db.insert(dbMod.schema.events).values({
        title: `__TEST_${runId}_Quota_${i}`,
        category: 'RAPAT_ON',
        basePoints: 5,
        alfaPenalty: -10,
        eventDate: tomorrow,
        startTime: '09:00:00',
        secretKey: '0123456789abcdef0123456789abcdef01234567',
        sessionPin: '123456',
        status: 'OPEN',
        createdBy: bphUserId,
      }).returning({ id: dbMod.schema.events.id })
      quotaEventIds.push(qEv!.id)
      createdEventIds.push(qEv!.id)

      await db.insert(dbMod.schema.leaveRequests).values({
        userId: beswanQuotaId,
        eventId: qEv!.id,
        leaveType: 'REGULER_H1',
        reason: 'Alasan uji kuota maksimal delapan kali izin',
        letterUrl: 'https://example.com/q.pdf',
        approvalStatus: 'APPROVED',
        reviewedBy: bphUserId,
      })
    }

    // Pengajuan ke-9 ditolak 409 oleh endpoint beswan
    const ninthLeave = await bq.json('POST', '/api/beswan/leaves', {
      eventId: quotaEventIds[0],
      leaveType: 'REGULER_H1',
      reason: 'Mencoba mengajukan izin kesembilan melebihi kuota',
      letterUrl: 'https://example.com/9.pdf',
    })
    expect(ninthLeave.status).toBe(409)

    // Persetujuan ke-9 juga ditolak 409 oleh endpoint BPH
    const [pending9] = await db.insert(dbMod.schema.leaveRequests).values({
      userId: beswanQuotaId,
      eventId: evFutureId,
      leaveType: 'REGULER_H1',
      reason: 'Pengajuan pending untuk uji tolak kuota di BPH',
      letterUrl: 'https://example.com/p9.pdf',
      approvalStatus: 'PENDING',
    }).returning({ id: dbMod.schema.leaveRequests.id })
    const bphRejectQuota = await bph.json('PATCH', `/api/bph/leaves/${pending9!.id}`, { action: 'APPROVE' })
    expect(bphRejectQuota.status).toBe(409)
  })

  it('Bonus proker BPH & Export XLSX/DOCX/CSV menghasilkan arsip valid', async () => {
    const bph = createSessionClient()
    await bph.json('POST', '/api/auth/login', { noReg: bphNoReg, password: testPass })

    const bonusRes = await bph.json<{ ok: boolean; bonus: { points: number } }>('POST', '/api/bph/bonus', {
      userId: beswan1Id,
      activityName: `__TEST_${runId}_Proker`,
      points: 12,
      notes: 'Panitia dokumentasi',
    })
    expect(bonusRes.status).toBe(200)
    expect(bonusRes.data.bonus.points).toBe(12)

    const xlsxRes = await bph.call('GET', '/api/bph/export?quarter=ALL&format=xlsx')
    expect(xlsxRes.status).toBe(200)
    expect(xlsxRes.headers.get('content-type')).toContain('spreadsheetml.sheet')
    const xlsxBytes = new Uint8Array(await xlsxRes.arrayBuffer())
    const xlsxFiles = unzipSync(xlsxBytes)
    expect(Object.keys(xlsxFiles)).toContain('xl/workbook.xml')
    const wbXml = strFromU8(xlsxFiles['xl/workbook.xml']!)
    expect(wbXml).toContain('name="Rekap Keaktifan"')
    expect(wbXml).toContain('name="Ringkasan"')
    expect(wbXml).toContain('name="Metode"')

    const docxRes = await bph.call('GET', '/api/bph/export?quarter=ALL&format=docx')
    expect(docxRes.status).toBe(200)
    expect(docxRes.headers.get('content-type')).toContain('wordprocessingml.document')
    const docxBytes = new Uint8Array(await docxRes.arrayBuffer())
    expect(Object.keys(unzipSync(docxBytes))).toContain('word/document.xml')

    const csvRes = await bph.call('GET', '/api/bph/export?quarter=ALL&format=csv')
    expect(csvRes.status).toBe(200)
    expect(csvRes.headers.get('content-type')).toContain('text/csv')
    const csvText = await csvRes.text()
    expect(csvText).toContain('Laporan Observasi dan Rekomendasi Paguyuban')
    expect(csvText).toContain('LAMPIRAN PERSENTASE KEAKTIFAN')
  })

  it('Super Admin grant/revoke izin Kelola Paguyuban, jam masuk mandiri, dan validasi radius GPS opsional 500m', async () => {
    const superAdmin = createSessionClient()
    const b1 = createSessionClient()
    const b2 = createSessionClient()

    await superAdmin.json('POST', '/api/auth/login', { noReg: bphNoReg, password: testPass })
    await b1.json('POST', '/api/auth/login', { noReg: beswan1NoReg, password: testPass })
    await b2.json('POST', '/api/auth/login', { noReg: beswan2NoReg, password: testPass })

    // 1. Super Admin memberi izin Kelola Paguyuban ke beswan1 -> langsung bisa akses /api/bph/*
    expect((await b1.json('POST', '/api/bph/events', {})).status).toBe(403)
    const grant = await superAdmin.json('PATCH', `/api/bph/members/${beswan1Id}/access`, { canManageOrg: true })
    expect(grant.status).toBe(200)

    // beswan1 yang kini punya izin Kelola Paguyuban bukan Super Admin -> tidak bisa ubah izin orang lain (403)
    expect((await b1.json('PATCH', `/api/bph/members/${beswan2Id}/access`, { canManageOrg: true })).status).toBe(403)

    // beswan1 buat agenda offline dengan batas lokasi GPS 500m di titik (1.4561, 124.8266)
    const today = todayWita()
    const geoEvRes = await b1.json<{ event: { id: string; secretKey: string; sessionPin: string; radiusMeters: number } }>(
      'POST',
      '/api/bph/events',
      {
        title: `__TEST_${runId}_Geo500m`,
        category: 'PAGUYUBAN_OFF',
        eventDate: today,
        startTime: '00:01',
        requireLocation: true,
        latitude: 1.4561,
        longitude: 124.8266,
        radiusMeters: 500,
        openNow: true,
      },
    )
    expect(geoEvRes.status).toBe(200)
    const geoEv = geoEvRes.data.event
    createdEventIds.push(geoEv.id)
    expect(geoEv.radiusMeters).toBe(500)

    // 2. Super Admin cabut izin beswan1 -> langsung 403 seketika tanpa logout
    const revoke = await superAdmin.json('PATCH', `/api/bph/members/${beswan1Id}/access`, { canManageOrg: false })
    expect(revoke.status).toBe(200)
    expect((await b1.json('POST', '/api/bph/events', {})).status).toBe(403)

    // 3. Uji check-in dengan batas lokasi 500m & jam masuk mandiri
    const validQr = buildQrPayload(geoEv.id, generateTotp(geoEv.secretKey))

    // Tanpa koordinat -> 400 LOCATION_REQUIRED
    const noGeo = await b2.json('POST', '/api/beswan/checkin', { mode: 'QR', payload: validQr, arrivedAt: '00:05' })
    expect(noGeo.status).toBe(400)

    // Koordinat di luar 500m (~1.1 km) -> 403 OUT_OF_RANGE
    const farGeo = await b2.json('POST', '/api/beswan/checkin', {
      mode: 'QR',
      payload: validQr,
      arrivedAt: '00:05',
      latitude: 1.4661,
      longitude: 124.8266,
    })
    expect(farGeo.status).toBe(403)

    // Dalam radius (~111m) + jam masuk mandiri 00:05 (tepat waktu terhadap 00:01 -> 15 poin penuh!)
    const okGeo = await b2.json<{ ok: boolean; points: number; distanceMeters: number; clock: string }>(
      'POST',
      '/api/beswan/checkin',
      {
        mode: 'QR',
        payload: validQr,
        arrivedAt: '00:05',
        latitude: 1.4571,
        longitude: 124.8266,
      },
    )
    expect(okGeo.status).toBe(200)
    expect(okGeo.data.points).toBe(15)
    expect(okGeo.data.clock).toBe('00:05')
    expect(okGeo.data.distanceMeters).toBeLessThanOrEqual(500)

    // 4. Koreksi BPH jadi IZIN otomatis muncul di halaman Izin & menambah kuota izin beswan
    const corrIzin = await superAdmin.json('PUT', `/api/bph/members/${beswan1Id}/attendance`, {
      eventId: geoEv.id,
      status: 'IZIN',
      reason: 'Sakit demam, surat izin menyusul ke pengurus',
    })
    expect(corrIzin.status).toBe(200)

    const leavesAfterIzin = await b1.json<{ quota: { used: number }; items: Array<{ eventId: string; approvalStatus: string }> }>(
      'GET',
      '/api/beswan/leaves',
    )
    expect(leavesAfterIzin.status).toBe(200)
    const syncedLeave = leavesAfterIzin.data.items.find(i => i.eventId === geoEv.id)
    expect(syncedLeave?.approvalStatus).toBe('APPROVED')

    // Jika BPH ubah lagi jadi HADIR, kuota izin otomatis dikembalikan (tidak nyangkut APPROVED)
    const usedBefore = leavesAfterIzin.data.quota.used
    const corrHadir = await superAdmin.json('PUT', `/api/bph/members/${beswan1Id}/attendance`, {
      eventId: geoEv.id,
      status: 'HADIR',
      arrivedAt: '00:10',
      reason: 'Ternyata hadir menyusul di lokasi',
    })
    expect(corrHadir.status).toBe(200)

    const leavesAfterHadir = await b1.json<{ quota: { used: number } }>('GET', '/api/beswan/leaves')
    expect(leavesAfterHadir.data.quota.used).toBe(usedBefore - 1)
  })
})
