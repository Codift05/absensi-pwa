import 'dotenv/config'
import { randomBytes, scrypt as _scrypt } from 'node:crypto'
import { promisify } from 'node:util'
import postgres from 'postgres'

/* ===========================================================================
   SEEDING DATA MASTER - Fase 1 Roadmap PRD
   Mengisi 63 beswan aktif (Reguler + Koas/Profesi) beserta Nomor Registrasi
   KSE, pengurus BPH, serta data kegiatan contoh agar dashboard langsung
   dapat diuji coba.

   Jalankan:  npm run db:seed
   =========================================================================== */

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, k: number) => Promise<Buffer>

const DEFAULT_PASSWORD = process.env.SEED_PASSWORD || 'SabuaKSE2025'

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, 64)
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`
}

/* --------------------------------------------------------- Data beswan */

const FIRST = [
  'Gabriela', 'Kevin', 'Pricilia', 'Rivaldo', 'Jessica', 'Steven', 'Natalia', 'Christian',
  'Angelina', 'Reynaldi', 'Michelle', 'Jonathan', 'Vanessa', 'Gregorius', 'Theresia', 'Alfredo',
  'Beatrix', 'Daniel', 'Elisabeth', 'Fernando', 'Grace', 'Hendrik', 'Indah', 'Joshua',
  'Kezia', 'Lukas', 'Maria', 'Nathan', 'Olivia', 'Patrick', 'Queenta', 'Ricardo',
  'Sarah', 'Timotius', 'Ursula', 'Victor', 'Wulan', 'Yoel', 'Zefanya', 'Anastasia',
  'Brian', 'Clarissa', 'Dennis', 'Eunike', 'Farrel', 'Gloria', 'Hizkia', 'Irene',
  'Jeremy', 'Karina', 'Leonard', 'Marcella', 'Nikolas', 'Priska', 'Raphael', 'Stefani',
  'Tirza', 'Umbu', 'Valen', 'Wilson', 'Yulita', 'Zacharia', 'Abigail',
]

const LAST = [
  'Mamahit', 'Sumual', 'Lumintang', 'Pangemanan', 'Rumondor', 'Wenas', 'Tulung', 'Kaunang',
  'Sondakh', 'Palar', 'Mangindaan', 'Wowor', 'Rondonuwu', 'Tangkudung', 'Kalalo', 'Mandey',
  'Supit', 'Lengkong', 'Tampi', 'Tuwaidan', 'Runtuwene', 'Posumah', 'Walangitan', 'Kumaat',
  'Sumendap', 'Rotinsulu', 'Maramis', 'Tampubolon', 'Sitanggang', 'Panjaitan', 'Simanjuntak',
  'Nainggolan', 'Hutapea', 'Siregar', 'Harahap', 'Pakaya', 'Hulalata', 'Ibrahim', 'Mokodompit',
  'Paputungan', 'Damopolii', 'Mamonto', 'Lahay', 'Gobel', 'Olii', 'Sahabu', 'Yunus',
  'Abdullah', 'Rahman', 'Pratama', 'Wijaya', 'Santoso', 'Utami', 'Permata', 'Anggraini',
  'Nugroho', 'Setiawan', 'Kurniawan', 'Hidayat', 'Saputra', 'Lestari', 'Maharani', 'Puspita',
]

const FACULTIES = [
  'Fakultas Kedokteran', 'Fakultas Teknik', 'Fakultas Ekonomi dan Bisnis',
  'Fakultas Hukum', 'Fakultas Ilmu Sosial dan Politik', 'Fakultas Pertanian',
  'Fakultas MIPA', 'Fakultas Perikanan dan Ilmu Kelautan', 'Fakultas Kesehatan Masyarakat',
  'Fakultas Ilmu Budaya', 'Fakultas Peternakan',
]

const BPH_POSITIONS = [
  'Ketua Paguyuban', 'Wakil Ketua Paguyuban', 'Sekretaris', 'Bendahara',
  'Koordinator Divisi Pelaporan',
]

/* Matriks poin Pasal 13 */
const CATS = [
  { code: 'YAYASAN_CAMP', base: 25, alfa: -15 },
  { code: 'YAYASAN_REG', base: 20, alfa: -15 },
  { code: 'PAGUYUBAN_OFF', base: 15, alfa: -10 },
  { code: 'PAGUYUBAN_ON', base: 10, alfa: -10 },
  { code: 'RAPAT_OFF', base: 10, alfa: -10 },
  { code: 'RAPAT_ON', base: 5, alfa: -10 },
] as const

const SAMPLE_EVENTS = [
  { title: 'Pelantikan Pengurus & Welcoming Beswan Baru', cat: 'PAGUYUBAN_OFF', loc: 'Auditorium UNSRAT' },
  { title: 'Rapat Perdana Kepanitiaan Sabua Mengajar', cat: 'RAPAT_OFF', loc: 'Sekretariat Paguyuban' },
  { title: 'Sharing Session Donatur KSE', cat: 'YAYASAN_REG', loc: 'Zoom Meeting' },
  { title: 'Rapat Koordinasi Divisi (Online)', cat: 'RAPAT_ON', loc: 'Google Meet' },
  { title: 'Bakti Sosial Sabua Peduli Tondano', cat: 'PAGUYUBAN_OFF', loc: 'Desa Tondano Selatan' },
  { title: 'Webinar Pengembangan Diri Beswan', cat: 'PAGUYUBAN_ON', loc: 'Zoom Meeting' },
  { title: 'Leadership Camp Yayasan Karya Salemba Empat', cat: 'YAYASAN_CAMP', loc: 'Bukit Kasih Kanonang' },
  { title: 'Evaluasi Triwulan & Rapat Pleno', cat: 'RAPAT_OFF', loc: 'Sekretariat Paguyuban' },
]

/* ------------------------------------------------------------- Utilitas */

/** PRNG deterministik supaya hasil seeding dapat diulang. */
function makeRng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x1_0000_0000
  }
}

function totpSecret(): string {
  return randomBytes(20).toString('hex')
}

function sessionPin(): string {
  return String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, '0')
}

function pointsFor(base: number, lateMinutes: number): number {
  if (lateMinutes <= 30) return base
  if (lateMinutes <= 60) return Math.round((base / 2) * 10) / 10
  return 1
}

function dateMinusDays(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Makassar' })
}

/* ------------------------------------------------------------------ Main */

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) {
    console.error('DATABASE_URL belum diset. Salin .env.example menjadi .env terlebih dahulu.')
    process.exit(1)
  }

  const sql = postgres(url, { max: 1, prepare: false })
  const rng = makeRng(20252026)

  console.log('→ Mengosongkan data lama…')
  await sql`TRUNCATE sp_counselings, incident_reports, bonus_points, leave_requests, attendances, events, users RESTART IDENTITY CASCADE`

  /* ---------------------------------------------------------- 1. Users */
  console.log('→ Menyiapkan 63 beswan aktif…')
  const passwordHash = await hashPassword(DEFAULT_PASSWORD)

  const people: {
    noReg: string; fullName: string; faculty: string
    studyGroup: 'REGULER' | 'KOAS_PROFESI'
    memberStatus: 'PENGURUS' | 'MAGANG'
    role: 'BESWAN' | 'BPH'
    position: string | null
  }[] = []

  for (let i = 0; i < 63; i++) {
    const first = FIRST[i % FIRST.length]!
    const last = LAST[(i * 7 + 3) % LAST.length]!
    const isKoas = i >= 54 // 9 beswan kelompok Koas & Profesi
    const isBph = i < BPH_POSITIONS.length

    people.push({
      noReg: `KSE-2025-${String(i + 1).padStart(3, '0')}`,
      fullName: `${first} ${last}`,
      faculty: isKoas ? 'Fakultas Kedokteran' : FACULTIES[i % FACULTIES.length]!,
      studyGroup: isKoas ? 'KOAS_PROFESI' : 'REGULER',
      memberStatus: i % 9 === 8 ? 'MAGANG' : 'PENGURUS',
      role: isBph ? 'BPH' : 'BESWAN',
      position: isBph ? BPH_POSITIONS[i]! : null,
    })
  }

  const users = await sql`
    INSERT INTO users ${sql(
      people.map(p => ({
        no_reg: p.noReg,
        full_name: p.fullName,
        faculty: p.faculty,
        phone: null,
        study_group: p.studyGroup,
        member_status: p.memberStatus,
        role: p.role,
        position: p.position,
        password_hash: passwordHash,
        is_active: true,
      })),
      'no_reg', 'full_name', 'faculty', 'phone', 'study_group',
      'member_status', 'role', 'position', 'password_hash', 'is_active',
    )}
    RETURNING id, no_reg, full_name, role
  `
  console.log(`  ✓ ${users.length} akun dibuat`)

  const ketua = users.find(u => u.no_reg === 'KSE-2025-001')!

  /* --------------------------------------------------------- 2. Events */
  console.log('→ Menyiapkan kegiatan contoh…')
  const eventRows = SAMPLE_EVENTS.map((e, i) => {
    const spec = CATS.find(c => c.code === e.cat)!
    return {
      title: e.title,
      description: null,
      category: e.cat,
      base_points: spec.base,
      alfa_penalty: spec.alfa,
      event_date: dateMinusDays((SAMPLE_EVENTS.length - i) * 9),
      start_time: i % 2 === 0 ? '16:00:00' : '19:00:00',
      end_time: i % 2 === 0 ? '18:00:00' : '21:00:00',
      location: e.loc,
      auth_mode: 'QR',
      secret_key: totpSecret(),
      session_pin: sessionPin(),
      status: 'CLOSED',
      closed_at: new Date(),
      created_by: ketua.id,
    }
  })

  /* Satu agenda yang presensinya sedang dibuka hari ini */
  eventRows.push({
    title: 'Rapat Rutin Bulanan Pengurus',
    description: null,
    category: 'RAPAT_OFF',
    base_points: 10,
    alfa_penalty: -10,
    event_date: dateMinusDays(0),
    start_time: '19:00:00',
    end_time: '21:00:00',
    location: 'Sekretariat Paguyuban',
    auth_mode: 'QR',
    secret_key: totpSecret(),
    session_pin: sessionPin(),
    status: 'OPEN',
    closed_at: null as unknown as Date,
    created_by: ketua.id,
  })

  /* Satu agenda mendatang untuk menguji pengajuan izin */
  eventRows.push({
    title: 'Kunjungan Donatur & Ramah Tamah',
    description: null,
    category: 'YAYASAN_REG',
    base_points: 20,
    alfa_penalty: -15,
    event_date: dateMinusDays(-7),
    start_time: '15:00:00',
    end_time: '17:00:00',
    location: 'Hotel Sintesa Peninsula Manado',
    auth_mode: 'QR',
    secret_key: totpSecret(),
    session_pin: sessionPin(),
    status: 'UPCOMING',
    closed_at: null as unknown as Date,
    created_by: ketua.id,
  })

  const events = await sql`
    INSERT INTO events ${sql(
      eventRows,
      'title', 'description', 'category', 'base_points', 'alfa_penalty',
      'event_date', 'start_time', 'end_time', 'location', 'auth_mode',
      'secret_key', 'session_pin', 'status', 'closed_at', 'created_by',
    )}
    RETURNING id, title, status, event_date, start_time, base_points, alfa_penalty, session_pin
  `
  console.log(`  ✓ ${events.length} kegiatan dibuat`)

  /* ---------------------------------------------------- 3. Attendances */
  console.log('→ Menyiapkan log presensi…')
  const closed = events.filter(e => e.status === 'CLOSED')
  const attendanceRows: Record<string, unknown>[] = []

  for (const ev of closed) {
    const startAt = new Date(`${ev.event_date.toISOString?.().slice(0, 10) ?? ev.event_date}T${ev.start_time}+08:00`)

    for (const u of users) {
      const roll = rng()

      if (roll < 0.74) {
        // Hadir - sebagian kecil terlambat
        const lateRoll = rng()
        const lateMinutes = lateRoll < 0.76 ? Math.floor(rng() * 25)
          : lateRoll < 0.93 ? 31 + Math.floor(rng() * 28)
            : 61 + Math.floor(rng() * 40)

        attendanceRows.push({
          user_id: u.id,
          event_id: ev.id,
          status: 'HADIR',
          checked_in_at: new Date(startAt.getTime() + lateMinutes * 60_000),
          late_minutes: lateMinutes,
          is_incomplete: false,
          emergency_exempt: false,
          points_earned: String(pointsFor(ev.base_points, lateMinutes)),
          method: rng() < 0.85 ? 'QR' : 'PIN',
          note: null,
        })
      } else if (roll < 0.87) {
        attendanceRows.push({
          user_id: u.id, event_id: ev.id, status: 'IZIN',
          checked_in_at: null, late_minutes: 0, is_incomplete: false,
          emergency_exempt: false, points_earned: '0', method: null, note: null,
        })
      } else {
        attendanceRows.push({
          user_id: u.id, event_id: ev.id, status: 'ALFA',
          checked_in_at: null, late_minutes: 0, is_incomplete: false,
          emergency_exempt: false, points_earned: String(ev.alfa_penalty),
          method: null, note: null,
        })
      }
    }
  }

  // Sisipkan bertahap agar pernyataan SQL tidak terlalu besar
  for (let i = 0; i < attendanceRows.length; i += 500) {
    const chunk = attendanceRows.slice(i, i + 500)
    await sql`
      INSERT INTO attendances ${sql(
        chunk as never,
        'user_id', 'event_id', 'status', 'checked_in_at', 'late_minutes',
        'is_incomplete', 'emergency_exempt', 'points_earned', 'method', 'note',
      )}
    `
  }
  console.log(`  ✓ ${attendanceRows.length} catatan presensi dibuat`)

  /* ------------------------------------------------- 4. Leave requests */
  const upcoming = events.find(e => e.status === 'UPCOMING')!
  const applicants = users.slice(10, 14)
  await sql`
    INSERT INTO leave_requests ${sql(
      applicants.map((u, i) => ({
        user_id: u.id,
        event_id: upcoming.id,
        leave_type: 'REGULER_H1',
        reason: i % 2 === 0
          ? 'Bertepatan dengan jadwal praktikum wajib yang tidak dapat ditinggalkan.'
          : 'Mendampingi keluarga yang sedang dirawat di rumah sakit.',
        letter_url: 'https://drive.google.com/file/d/contoh-surat-izin',
        approval_status: 'PENDING',
      })),
      'user_id', 'event_id', 'leave_type', 'reason', 'letter_url', 'approval_status',
    )}
  `
  console.log(`  ✓ ${applicants.length} pengajuan izin menunggu verifikasi`)

  /* -------------------------------------------------- 5. Bonus & insiden */
  await sql`
    INSERT INTO bonus_points ${sql(
      users.slice(20, 25).map(u => ({
        user_id: u.id,
        activity_name: 'Pelaksanaan Proker Sabua Mengajar, Divisi Sosial',
        points: 8,
        notes: 'Koordinator lapangan kegiatan belajar bersama anak pesisir.',
        granted_by: ketua.id,
      })),
      'user_id', 'activity_name', 'points', 'notes', 'granted_by',
    )}
  `

  const openEvent = events.find(e => e.status === 'OPEN')!

  console.log('\n════════════════════════════════════════════════════')
  console.log(' SEEDING SELESAI')
  console.log('════════════════════════════════════════════════════')
  console.log(` Beswan aktif        : ${users.length} orang`)
  console.log(` Kegiatan            : ${events.length} (${closed.length} ditutup, 1 dibuka, 1 akan datang)`)
  console.log(` Catatan presensi    : ${attendanceRows.length}`)
  console.log('')
  console.log(' Akun BPH (Ketua)    : KSE-2025-001')
  console.log(' Akun Beswan contoh  : KSE-2025-010')
  console.log(` Kata sandi semua    : ${DEFAULT_PASSWORD}`)
  console.log('')
  console.log(` Agenda dibuka       : ${openEvent.title}`)
  console.log(` PIN Sesi            : ${openEvent.session_pin}`)
  console.log('════════════════════════════════════════════════════\n')

  await sql.end()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
