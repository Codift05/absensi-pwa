import {
  pgTable, uuid, varchar, text, integer, numeric, boolean, doublePrecision,
  timestamp, date, time, index, uniqueIndex, pgEnum,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

/* ===========================================================================
   SKEMA DATABASE - PWA Presensi & Keaktifan PSKSE UNSRAT
   6 tabel relasional utama (PRD Bagian 6), indeks komposit untuk verifikasi
   presensi < 5 ms dan server-side pagination.
   =========================================================================== */

export const studyGroupEnum = pgEnum('study_group', ['REGULER', 'KOAS_PROFESI'])
export const memberStatusEnum = pgEnum('member_status', ['PENGURUS', 'MAGANG'])
export const roleEnum = pgEnum('role', ['BESWAN', 'BPH'])

/** Kategori kegiatan - Matriks Bobot Poin Pasal 13 Ayat 1 & 2 */
export const eventCategoryEnum = pgEnum('event_category', [
  'YAYASAN_CAMP',
  'YAYASAN_REG',
  'YAYASAN_OPSIONAL',
  'PAGUYUBAN_OFF',
  'PAGUYUBAN_ON',
  'RAPAT_OFF',
  'RAPAT_ON',
])

export const authModeEnum = pgEnum('auth_mode', ['QR', 'PIN'])
export const eventStatusEnum = pgEnum('event_status', ['UPCOMING', 'OPEN', 'CLOSED'])
export const attendanceStatusEnum = pgEnum('attendance_status', ['HADIR', 'IZIN', 'ALFA'])
export const leaveTypeEnum = pgEnum('leave_type', ['REGULER_H1', 'DARURAT_HARI_H'])
export const approvalStatusEnum = pgEnum('approval_status', ['PENDING', 'APPROVED', 'REJECTED'])

/* --------------------------------------------------------------------------
   1. users - identitas resmi 63 beswan PSKSE UNSRAT + hak akses peran
   -------------------------------------------------------------------------- */
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  noReg: varchar('no_reg', { length: 32 }).notNull().unique(),
  fullName: varchar('full_name', { length: 160 }).notNull(),
  faculty: varchar('faculty', { length: 120 }),
  phone: varchar('phone', { length: 24 }),
  studyGroup: studyGroupEnum('study_group').notNull().default('REGULER'),
  memberStatus: memberStatusEnum('member_status').notNull().default('PENGURUS'),
  role: roleEnum('role').notNull().default('BESWAN'),
  position: varchar('position', { length: 120 }),
  isSuperAdmin: boolean('is_super_admin').notNull().default(false),
  canManageOrg: boolean('can_manage_org').notNull().default(false),
  /*
   * Anggota Department Community Development. Atas keputusan rapat pengurus,
   * mereka tidak dikenai potongan poin dan tidak digiring menuju SP ketika
   * tidak mengikuti kegiatan, serta tidak terikat kuota 8 izin. Yang hadir
   * tetap memperoleh poin seperti beswan lain.
   *
   * Ini TIDAK bersumber dari Pedoman Dasar - di sana "community development"
   * tidak disebut sama sekali - melainkan dari Pasal 27, yang menyerahkan hal
   * yang belum ditetapkan kepada rapat pengurus.
   *
   * Disimpan sebagai kolom tersendiri, bukan ditebak dari teks `position`,
   * supaya penamaan jabatan boleh berubah tanpa diam-diam mencabut hak ini.
   */
  isComdev: boolean('is_comdev').notNull().default(false),
  passwordHash: text('password_hash').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  noRegIdx: uniqueIndex('users_no_reg_idx').on(t.noReg),
  activeRoleIdx: index('users_active_role_idx').on(t.isActive, t.role),
  nameIdx: index('users_name_idx').on(t.fullName),
}))

/* --------------------------------------------------------------------------
   2. events - jadwal kegiatan, bobot poin Pasal 13, kunci rahasia TOTP/PIN
   -------------------------------------------------------------------------- */
export const events = pgTable('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description'),
  category: eventCategoryEnum('category').notNull(),
  basePoints: integer('base_points').notNull(),
  alfaPenalty: integer('alfa_penalty').notNull(),
  eventDate: date('event_date').notNull(),
  startTime: time('start_time').notNull(),
  endTime: time('end_time'),
  location: varchar('location', { length: 200 }),
  requireLocation: boolean('require_location').notNull().default(false),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  radiusMeters: integer('radius_meters').notNull().default(500),
  authMode: authModeEnum('auth_mode').notNull().default('QR'),
  secretKey: varchar('secret_key', { length: 64 }).notNull(),
  sessionPin: varchar('session_pin', { length: 6 }).notNull(),
  status: eventStatusEnum('status').notNull().default('UPCOMING'),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  createdBy: uuid('created_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  dateIdx: index('events_date_idx').on(t.eventDate),
  statusDateIdx: index('events_status_date_idx').on(t.status, t.eventDate),
}))

/* --------------------------------------------------------------------------
   3. attendances - log kehadiran + hasil kalkulasi poin aktual
   -------------------------------------------------------------------------- */
export const attendances = pgTable('attendances', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  eventId: uuid('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
  status: attendanceStatusEnum('status').notNull(),
  checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  checkinLat: doublePrecision('checkin_lat'),
  checkinLng: doublePrecision('checkin_lng'),
  distanceMeters: integer('distance_meters'),
  lateMinutes: integer('late_minutes').notNull().default(0),
  isIncomplete: boolean('is_incomplete').notNull().default(false),
  emergencyExempt: boolean('emergency_exempt').notNull().default(false),
  pointsEarned: numeric('points_earned', { precision: 5, scale: 1 }).notNull().default('0'),
  /* Tingkat poin Pasal 13 Ayat 3 yang ditetapkan BPH secara manual
     (PENUH / SETENGAH / SATU). NULL berarti poin mengikuti jam kedatangan,
     dan itulah keadaan setiap baris yang lahir dari pemindaian QR maupun PIN.
     Kolom ini harus ikut dibaca setiap kali poin dihitung ulang, kalau tidak
     penetapan BPH akan terhapus diam-diam saat kegiatannya disunting. */
  pointsTier: varchar('points_tier', { length: 10 }),
  method: varchar('method', { length: 12 }),
  note: text('note'),
  /* Jejak koreksi manual oleh BPH. Catatan ini penting karena perubahan
     status presensi ikut menentukan rekomendasi Surat Peringatan yang
     dikirim ke Yayasan, sehingga harus bisa ditelusuri siapa yang mengubah
     dan kapan. */
  correctedBy: uuid('corrected_by').references(() => users.id),
  correctedAt: timestamp('corrected_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  /* Indeks komposit (user_id, event_id) - anti presensi ganda & verifikasi cepat */
  userEventIdx: uniqueIndex('attendances_user_event_idx').on(t.userId, t.eventId),
  eventStatusIdx: index('attendances_event_status_idx').on(t.eventId, t.status),
  userStatusIdx: index('attendances_user_status_idx').on(t.userId, t.status),
  checkedInIdx: index('attendances_checked_in_idx').on(t.checkedInAt),
}))

/* --------------------------------------------------------------------------
   4. leave_requests - perizinan daring, kuota maksimal 8 kali (Pasal 9 Ayat 6)
   -------------------------------------------------------------------------- */
export const leaveRequests = pgTable('leave_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  eventId: uuid('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
  leaveType: leaveTypeEnum('leave_type').notNull(),
  reason: text('reason').notNull(),
  letterUrl: text('letter_url'),
  approvalStatus: approvalStatusEnum('approval_status').notNull().default('PENDING'),
  reviewedBy: uuid('reviewed_by').references(() => users.id),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewNote: text('review_note'),
  /*
   * Benar bila izin ini TIDAK diajukan beswan, melainkan langsung diberikan
   * pengelola saat membetulkan presensi. Perizinan seperti itu memang tidak
   * punya surat, jadi layar tidak boleh menagihnya atau menampilkannya sebagai
   * berkas yang hilang. Sebelumnya hal ini hanya dapat ditebak dari kecocokan
   * teks `review_note`, yang berubah begitu kalimatnya diperbaiki.
   */
  grantedByBph: boolean('granted_by_bph').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  userEventIdx: uniqueIndex('leave_user_event_idx').on(t.userId, t.eventId),
  statusIdx: index('leave_status_idx').on(t.approvalStatus),
  userApprovalIdx: index('leave_user_approval_idx').on(t.userId, t.approvalStatus),
}))

/* --------------------------------------------------------------------------
   5. bonus_points - poin tambahan proker divisi non-kepanitiaan
   -------------------------------------------------------------------------- */
export const bonusPoints = pgTable('bonus_points', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  activityName: varchar('activity_name', { length: 200 }).notNull(),
  points: integer('points').notNull(),
  notes: text('notes'),
  grantedBy: uuid('granted_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  userIdx: index('bonus_user_idx').on(t.userId),
  createdIdx: index('bonus_created_idx').on(t.createdAt),
}))

/* --------------------------------------------------------------------------
   6. incident_reports - kronologi dugaan pelanggaran (Bagian 4 Laporan ANCD)
   -------------------------------------------------------------------------- */
export const incidentReports = pgTable('incident_reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  incidentDate: date('incident_date').notNull(),
  location: varchar('location', { length: 200 }),
  chronology: text('chronology').notNull(),
  evidenceNotes: text('evidence_notes'),
  isCounseled: boolean('is_counseled').notNull().default(false),
  reportedBy: uuid('reported_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  userIdx: index('incident_user_idx').on(t.userId),
  dateIdx: index('incident_date_idx').on(t.incidentDate),
}))

/* --------------------------------------------------------------------------
   Catatan pembinaan radar SP (penanda "sudah dibina" per ambang batas)
   -------------------------------------------------------------------------- */
export const spCounselings = pgTable('sp_counselings', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  level: integer('level').notNull(), // 1 | 2 | 3
  isCounseled: boolean('is_counseled').notNull().default(false),
  counseledAt: timestamp('counseled_at', { withTimezone: true }),
  counseledBy: uuid('counseled_by').references(() => users.id),
  note: text('note'),
}, (t) => ({
  userLevelIdx: uniqueIndex('sp_user_level_idx').on(t.userId, t.level),
}))

/* --------------------------------------------------------------------------
   Relasi
   -------------------------------------------------------------------------- */
export const usersRelations = relations(users, ({ many }) => ({
  attendances: many(attendances),
  leaveRequests: many(leaveRequests),
  bonusPoints: many(bonusPoints),
}))

export const eventsRelations = relations(events, ({ many, one }) => ({
  attendances: many(attendances),
  leaveRequests: many(leaveRequests),
  creator: one(users, { fields: [events.createdBy], references: [users.id] }),
}))

export const attendancesRelations = relations(attendances, ({ one }) => ({
  user: one(users, { fields: [attendances.userId], references: [users.id] }),
  event: one(events, { fields: [attendances.eventId], references: [events.id] }),
}))

export const leaveRequestsRelations = relations(leaveRequests, ({ one }) => ({
  user: one(users, { fields: [leaveRequests.userId], references: [users.id] }),
  event: one(events, { fields: [leaveRequests.eventId], references: [events.id] }),
  reviewer: one(users, { fields: [leaveRequests.reviewedBy], references: [users.id] }),
}))

export type User = typeof users.$inferSelect
export type Event = typeof events.$inferSelect
export type Attendance = typeof attendances.$inferSelect
export type LeaveRequest = typeof leaveRequests.$inferSelect
export type BonusPoint = typeof bonusPoints.$inferSelect
export type IncidentReport = typeof incidentReports.$inferSelect
