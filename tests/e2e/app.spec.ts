import { expect, test } from '@playwright/test'
import { eq, inArray } from 'drizzle-orm'
import { initTestEnv } from '../integration/harness'
import { hashPassword } from '../../server/utils/auth'

const runId = Date.now().toString(36)
const testPass = 'E2ePass!2026'
const bphNoReg = `E2E_BPH_${runId}`
const beswanNoReg = `E2E_BSW_${runId}`
const eventTitle = `E2E Agenda ${runId}`

const createdUserIds: string[] = []
const createdEventIds: string[] = []
let dbMod: typeof import('../../server/database')

test.describe('E2E Browser Flows (isolated Neon test-suite branch)', () => {
  test.beforeAll(async () => {
    initTestEnv()
    dbMod = await import('../../server/database')
    const db = dbMod.useDb()
    const pwHash = await hashPassword(testPass)

    const inserted = await db.insert(dbMod.schema.users).values([
      {
        noReg: bphNoReg,
        fullName: `E2E BPH ${runId}`,
        role: 'BPH',
        isSuperAdmin: true,
        canManageOrg: true,
        studyGroup: 'REGULER',
        memberStatus: 'PENGURUS',
        passwordHash: pwHash,
      },
      {
        noReg: beswanNoReg,
        fullName: `E2E Beswan ${runId}`,
        role: 'BESWAN',
        studyGroup: 'REGULER',
        memberStatus: 'PENGURUS',
        passwordHash: pwHash,
      },
    ]).returning({ id: dbMod.schema.users.id })

    for (const u of inserted) createdUserIds.push(u.id)
  })

  test.afterAll(async () => {
    if (!dbMod) return
    const db = dbMod.useDb()
    const eventsToDelete = await db.select({ id: dbMod.schema.events.id })
      .from(dbMod.schema.events)
      .where(eq(dbMod.schema.events.title, eventTitle))
    for (const ev of eventsToDelete) {
      if (!createdEventIds.includes(ev.id)) createdEventIds.push(ev.id)
    }

    if (createdEventIds.length > 0) {
      await db.delete(dbMod.schema.events).where(inArray(dbMod.schema.events.id, createdEventIds))
    }
    if (createdUserIds.length > 0) {
      await db.delete(dbMod.schema.users).where(inArray(dbMod.schema.users.id, createdUserIds))
    }
  })

  test('Manifest PWA tersedia dan valid', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest')
    expect(res.status()).toBe(200)
    const manifest = await res.json()
    expect(manifest.name).toBe('Portal Presensi & Keaktifan PSKSE UNSRAT')
    expect(manifest.display).toBe('standalone')
  })

  test('Alur penuh: BPH buat agenda & buka proyektor QR -> Beswan login, presensi via PIN, cek riwayat, & guard /bph', async ({ browser }) => {
    const bphContext = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const beswanContext = await browser.newContext({ viewport: { width: 390, height: 844 } })

    const bphPage = await bphContext.newPage()
    const beswanPage = await beswanContext.newPage()

    try {
      // 1. BPH Login
      await bphPage.goto('/login')
      await expect(bphPage.getByText('absen.kse')).toBeVisible()
      await bphPage.getByRole('button', { name: 'Lanjut ke halaman masuk' }).click()
      await bphPage.getByRole('button', { name: 'Pengurus BPH' }).click()
      await bphPage.locator('#noreg').fill(bphNoReg)
      await bphPage.locator('#pw').fill(testPass)
      await bphPage.getByRole('button', { name: 'Masuk', exact: true }).click()
      await bphPage.waitForURL((url) => !url.pathname.startsWith('/login'))

      // 2. BPH buat agenda baru yang langsung dibuka
      await bphPage.goto('/bph/agenda')
      await bphPage.getByRole('button', { name: 'Buat agenda baru' }).click()
      await bphPage.locator('#t').fill(eventTitle)
      await bphPage.locator('#s').fill('23:59')
      await bphPage.getByText('Langsung buka presensi').click()
      await bphPage.getByRole('button', { name: 'Simpan Agenda' }).click()

      const eventCard = bphPage.locator('article', { hasText: eventTitle })
      await expect(eventCard).toBeVisible()
      await expect(eventCard.getByText('Presensi dibuka')).toBeVisible()

      // 3. Buka layar proyektor: verifikasi Dynamic QR image & ambil PIN 6 digit
      await eventCard.getByRole('link', { name: 'Proyektor' }).click()
      await bphPage.waitForURL(/\/bph\/proyektor\//)

      const qrImg = bphPage.getByRole('img', { name: 'Kode QR presensi' })
      await expect(qrImg).toBeVisible()
      const qrSrc = await qrImg.getAttribute('src')
      expect(qrSrc).toMatch(/^data:image\/png;base64,/)

      await expect(bphPage.getByText('Kode berganti otomatis')).toBeVisible()
      const pinLocator = bphPage.locator('section p').filter({ hasText: /^\d{6}$/ })
      await expect(pinLocator).toBeVisible()
      const sessionPin = (await pinLocator.textContent())!.trim()
      expect(sessionPin).toMatch(/^\d{6}$/)

      // 4. Beswan akses / (redirect ke /login) lalu login di viewport mobile 390x844
      await beswanPage.goto('/')
      await beswanPage.waitForURL(/\/login/)
      await expect(beswanPage.getByText('absen.kse')).toBeVisible()
      await beswanPage.getByRole('button', { name: 'Lanjut ke halaman masuk' }).click()
      await beswanPage.locator('#noreg').fill(beswanNoReg)
      await beswanPage.locator('#pw').fill(testPass)
      await beswanPage.getByRole('button', { name: 'Masuk', exact: true }).click()
      await beswanPage.waitForURL('/')

      // Pastikan layout mobile tidak overflow horizontal
      const noHorizontalOverflow = await beswanPage.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      )
      expect(noHorizontalOverflow).toBe(true)

      // 5. Beswan tidak bisa membuka halaman BPH
      await beswanPage.goto('/bph/agenda')
      await beswanPage.waitForURL('/')

      // 6. Beswan presensi memakai PIN 6 digit dari layar proyektor
      await beswanPage.goto('/scan?mode=pin')
      for (let i = 0; i < 6; i++) {
        await beswanPage.getByLabel(`Digit ke-${i + 1}`).fill(sessionPin[i]!)
      }

      await expect(beswanPage.getByText('Presensi Tercatat')).toBeVisible()
      await expect(beswanPage.getByText(eventTitle)).toBeVisible()
      await expect(beswanPage.getByText('+10')).toBeVisible()

      // 7. Cek muncul di halaman Riwayat
      await beswanPage.goto('/riwayat')
      await expect(beswanPage.getByText(eventTitle)).toBeVisible()
    } finally {
      await bphContext.close()
      await beswanContext.close()
    }
  })
})
