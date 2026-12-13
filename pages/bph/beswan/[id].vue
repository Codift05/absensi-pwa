<script setup lang="ts">
import { AlertTriangle, PencilLine, CheckCircle2, ShieldCheck, Users, ChevronRight, FileText, ExternalLink, UserRound, Sprout } from 'lucide-vue-next'
import { errMessage, fmtPoints, fmtPercent } from '~/utils/format'
import { POINT_TIERS, arrivalPointsForTier, applyCompletionRule, type PointTier } from '~~/server/utils/points'

const route = useRoute()
const toast = useToast()
const { isSuperAdmin, user: me } = useAuth()
const id = computed(() => String(route.params.id))

/*
 * Berkas ini dapat dibuka dari dua tempat: daftar Kelola Beswan, dan baris
 * nama di Laporan Yayasan. Tombol kembali harus memulangkan ke tempat asal,
 * kalau tidak BPH yang sedang menelusuri peringkat akan terlempar ke daftar
 * lain dan kehilangan posisi bacanya.
 */
const asal = computed(() => {
  if (route.query.dari === 'laporan') {
    const q = route.query.quarter
    return { label: 'Laporan Yayasan', to: `/bph/laporan${q ? `?quarter=${q}` : ''}` }
  }
  if (route.query.dari === 'radar') return { label: 'Radar SP', to: '/bph/radar' }
  return { label: 'Kelola Beswan', to: '/bph/beswan' }
})

const togglingAccess = ref(false)
async function toggleOrgAccess() {
  if (!data.value || togglingAccess.value) return
  togglingAccess.value = true
  const next = !data.value.profile.canManageOrg
  try {
    await $fetch(`/api/bph/members/${id.value}/access`, {
      method: 'PATCH',
      body: { canManageOrg: next },
    })
    toast.success(next ? 'Akses Kelola Paguyuban diaktifkan.' : 'Akses Kelola Paguyuban dicabut.')
    await refresh()
  } catch (e) {
    toast.error(errMessage(e, 'Gagal mengubah izin akses.'))
  } finally {
    togglingAccess.value = false
  }
}

/*
 * Periode mengikuti filter triwulan yang sedang dipakai di halaman asal.
 * Tanpa ini, baris yang di Laporan tertulis 20% bisa terbuka menjadi angka
 * lain di sini, dan BPH menyangka salah satunya keliru.
 */
const periode = computed(() => (route.query.quarter ? String(route.query.quarter) : undefined))

const { data, refresh, pending, error } = await useFetch(
  () => `/api/bph/members/${id.value}`,
  { query: { quarter: periode }, lazy: false },
)

useHead({ title: () => `${data.value?.profile.fullName ?? 'Beswan'} · BPH PSKSE UNSRAT` })

const GROUP = { REGULER: 'Reguler', KOAS_PROFESI: 'Koas & Profesi' }

/* Pasal 9 Ayat 6: pengajuan biasa paling lambat H-1, sisanya jalur darurat. */
const JENIS_IZIN: Record<string, string> = {
  REGULER_H1: 'Diajukan H-1',
  DARURAT_HARI_H: 'Darurat hari-H',
}

const STATUS_UI: Record<string, { label: string; cls: string }> = {
  HADIR: { label: 'Hadir', cls: 'bg-tint text-emerald-deep' },
  IZIN: { label: 'Izin', cls: 'bg-[#E0E7FF] text-[#3730A3]' },
  ALFA: { label: 'Alfa', cls: 'bg-coral-tint text-coral-ink' },
}

/* ------------------------------------------------- Formulir koreksi */

type Baris = NonNullable<typeof data.value>['timeline'][number]

const sheet = ref(false)
const saving = ref(false)
const target = ref<Baris | null>(null)
const form = reactive({
  status: 'HADIR' as 'HADIR' | 'IZIN' | 'ALFA',
  arrivedAt: '',
  pointsTier: 'AUTO' as PointTier,
  isIncomplete: false,
  emergencyExempt: false,
  reason: '',
})

function buka(b: Baris) {
  target.value = b
  form.status = (b.status ?? 'HADIR') as typeof form.status
  form.arrivedAt = b.status === 'HADIR' && b.clock !== '-' ? b.clock : b.startTime
  form.pointsTier = b.pointsTier ?? 'AUTO'
  form.isIncomplete = b.isIncomplete
  form.emergencyExempt = b.emergencyExempt
  form.reason = ''
  sheet.value = true
}

/* ----------------------------------------------- Pratinjau poin

   Angka yang akan tersimpan dihitung ulang di layar memakai fungsi yang sama
   persis dengan yang dipakai peladen. BPH yang sedang menurunkan poin seorang
   beswan berhak melihat akibatnya sebelum menekan simpan, bukan sesudahnya.
   Peladen tetap menghitung sendiri dan tidak pernah mempercayai angka ini. */

function keMenit(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

const menitTelat = computed(() => {
  if (!target.value) return 0
  const datang = keMenit(form.arrivedAt)
  const mulai = keMenit(target.value.startTime)
  if (datang === null || mulai === null) return 0
  return Math.max(0, datang - mulai)
})

/** Poin satu tingkat sebelum aturan ketuntasan Ayat 4 diterapkan. */
function poinTingkat(code: PointTier): number {
  if (!target.value) return 0
  return arrivalPointsForTier({
    tier: code === 'AUTO' ? null : code,
    basePoints: target.value.basePoints,
    lateMinutes: menitTelat.value,
  }).points
}

const poinAkhir = computed(() => {
  if (!target.value) return 0
  if (form.status === 'IZIN') return 0
  /* Anggota Community Development tidak dikenai potongan ketidakhadiran. */
  if (form.status === 'ALFA') return data.value?.profile.isComdev ? 0 : target.value.alfaPenalty
  return applyCompletionRule(poinTingkat(form.pointsTier), form.isIncomplete, form.emergencyExempt)
})

const dasarPoin = computed(() => {
  if (form.status === 'IZIN') return 'Izin resmi bernilai 0 poin (Pasal 13 Ayat 2 huruf d).'
  if (form.status === 'ALFA') {
    return data.value?.profile.isComdev
      ? 'Anggota Community Development dibebaskan dari potongan alfa.'
      : 'Potongan ketidakhadiran menurut Pasal 13 Ayat 1.'
  }
  const bagian: string[] = []
  bagian.push(form.pointsTier === 'AUTO'
    ? (menitTelat.value > 0 ? `terlambat ${menitTelat.value} menit` : 'tepat waktu')
    : 'tingkat poin ditetapkan BPH')
  if (form.isIncomplete) {
    bagian.push(form.emergencyExempt
      ? 'tidak tuntas namun ada bukti darurat, poin kembali penuh (Ayat 4)'
      : 'tidak mengikuti sampai tuntas, dipotong setengah (Ayat 4)')
  }
  return `${bagian.join(' · ')}.`
})

async function simpan() {
  if (saving.value || !target.value) return
  saving.value = true
  try {
    const res = await $fetch(`/api/bph/members/${id.value}/attendance`, {
      method: 'PUT',
      body: { eventId: target.value.eventId, ...form },
    })
    toast.success(`Tersimpan: ${res.status}, ${fmtPoints(res.points)} poin.`)
    sheet.value = false
    await refresh()
  } catch (e) {
    toast.error(errMessage(e, 'Koreksi gagal disimpan.'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UiScreen>
    <UiScreenHeader
      :title="data?.profile.fullName ?? 'Memuat…'"
      :subtitle="data ? `${data.profile.noReg} · ${GROUP[data.profile.studyGroup]}` : ''"
      :back="asal.to"
    />

    <UiErrorState
      v-if="error"
      :error="error"
      what="berkas beswan"
      :retrying="pending"
      class="mb-4"
      @retry="refresh()"
    />

    <template v-else-if="data">
      <!-- Ringkasan -->
      <section class="ds-card mb-3 overflow-hidden" style="border-radius:22px">
        <div class="grid grid-cols-3 divide-x divide-hairline">
          <div class="px-3 py-3 text-center">
            <p class="text-[11px] text-text-muted">Total Poin</p>
            <p class="text-h2 font-bold tabular-nums text-text-primary">
              {{ fmtPoints(data.recap?.totalPoints ?? 0) }}
            </p>
          </div>
          <div class="px-3 py-3 text-center">
            <p class="text-[11px] text-text-muted">Keaktifan</p>
            <p class="text-h2 font-bold tabular-nums text-text-primary">
              {{ fmtPercent(data.recap?.attendancePercent ?? 0) }}
            </p>
          </div>
          <div class="px-3 py-3 text-center">
            <p class="text-[11px] text-text-muted">Kuota Izin</p>
            <p class="text-h2 font-bold tabular-nums text-text-primary">
              {{ data.quota.used }}<span class="text-caption font-medium text-text-muted">/{{ data.quota.max ?? 'tak terbatas' }}</span>
            </p>
          </div>
        </div>
        <div class="border-t border-hairline px-4 py-2.5 text-[11px] text-text-muted">
          {{ data.recap?.hadir ?? 0 }} hadir · {{ data.recap?.izin ?? 0 }} izin ·
          {{ data.recap?.alfa ?? 0 }} alfa dari {{ data.recap?.accountableEvents ?? 0 }} kegiatan tanggungannya
        </div>
      </section>

      <!--
        Hak khusus COMDEV. Ditulis terbuka supaya BPH tahu persis mengapa
        angka orang ini berbeda dari beswan lain, dan dari mana dasarnya -
        sebab dasarnya bukan Pedoman, melainkan keputusan rapat pengurus.
      -->
      <section
        v-if="data.profile.isComdev"
        class="mb-3 rounded-[20px] bg-tint px-4 py-3.5"
      >
        <p class="flex items-center gap-1.5 text-caption font-semibold text-emerald-deep">
          <Sprout :size="15" :stroke-width="2.2" class="shrink-0" aria-hidden="true" />
          Community Development
        </p>
        <ul class="mt-1.5 space-y-1 text-[11px] leading-relaxed text-emerald-deep/90">
          <li>· Hadir tetap mendapat poin seperti beswan lain</li>
          <li>· Tidak hadir tidak dipotong poin dan tidak menghitung menuju SP</li>
          <li>· Tidak terikat kuota 8 izin</li>
          <li>· Potongan tetap dapat diberikan manual bila sengaja tidak mengikuti kegiatan</li>
        </ul>
      </section>

      <!--
        Jalur ke portal Kelola Beswan. Hanya muncul bila berkas ini dibuka dari
        luar portal itu (mis. dari Laporan), karena kalau datang dari daftarnya
        sendiri tombol kembali sudah mengantar ke tempat yang sama.
      -->
      <NuxtLink
        v-if="route.query.dari"
        to="/bph/beswan"
        class="ds-card ds-tap mb-3 flex items-center gap-3 px-4 py-3.5"
        style="border-radius:20px"
      >
        <Users :size="17" :stroke-width="2.2" class="shrink-0 text-emerald-deep" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block text-caption font-semibold text-text-primary">Kelola Beswan</span>
          <span class="block text-[11px] text-text-muted">Cari beswan lain dan betulkan catatan presensinya</span>
        </span>
        <ChevronRight :size="16" :stroke-width="2.2" class="shrink-0 text-text-muted" aria-hidden="true" />
      </NuxtLink>

      <!-- Kontrol izin Kelola Paguyuban (khusus Super Admin) -->
      <section
        v-if="isSuperAdmin && data.profile.id !== me?.id"
        class="ds-card mb-3 flex items-center justify-between gap-3 px-4 py-3.5"
        style="border-radius:20px"
      >
        <div class="min-w-0">
          <p class="flex items-center gap-1.5 text-caption font-semibold text-text-primary">
            <ShieldCheck :size="15" :stroke-width="2.2" class="text-emerald-deep" />
            Akses Kelola Paguyuban
          </p>
          <p class="mt-0.5 text-[11px] text-text-muted">
            {{ data.profile.canManageOrg ? 'Diizinkan membuka portal Kelola Paguyuban.' : 'Hanya dapat mengakses portal Beswan Pribadi.' }}
          </p>
        </div>
        <button
          type="button"
          class="ds-tap shrink-0 rounded-full px-3.5 py-2 text-caption font-semibold"
          :class="data.profile.canManageOrg ? 'bg-coral-tint text-coral-ink' : 'bg-[#A3F752] text-[#111111]'"
          :disabled="togglingAccess"
          @click="toggleOrgAccess"
        >
          {{ togglingAccess ? 'Menyimpan…' : data.profile.canManageOrg ? 'Cabut Izin' : 'Izinkan' }}
        </button>
      </section>

      <!-- Peringatan kegiatan tanpa catatan -->
      <div
        v-if="data.missingCount > 0"
        class="mb-3 flex items-start gap-2.5 rounded-[18px] bg-amber-tint px-4 py-3"
      >
        <AlertTriangle :size="15" :stroke-width="2.2" class="mt-0.5 shrink-0 text-amber-ink" aria-hidden="true" />
        <p class="text-[11px] text-amber-ink">
          {{ data.missingCount }} kegiatan belum punya catatan presensi untuk beswan ini, biasanya karena
          ia bergabung setelah kegiatan tersebut ditutup. Kegiatan itu tidak dihitung sebagai
          tanggungannya. Ketuk barisnya bila memang perlu dicatat.
        </p>
      </div>

      <!-- Riwayat lengkap, termasuk yang belum punya catatan -->
      <div class="mb-2">
        <h2 class="text-body font-semibold text-text-primary">Riwayat Presensi</h2>
        <p class="text-[11px] text-text-muted">Ketuk satu baris untuk membetulkan status atau jam kedatangannya</p>
      </div>

      <section class="ds-card mb-4 overflow-hidden" style="border-radius:22px">
        <div class="divide-y divide-hairline">
          <button
            v-for="b in data.timeline"
            :key="b.eventId"
            type="button"
            class="ds-tap flex w-full items-center gap-3 px-4 py-3 text-left"
            @click="buka(b)"
          >
            <span class="min-w-0 flex-1">
              <span class="block text-caption font-semibold text-text-primary truncate">{{ b.title }}</span>
              <span class="block text-[11px] text-text-muted truncate">
                {{ b.dateLabel }} · {{ b.categoryLabel }}
                <template v-if="b.status === 'HADIR' && b.clock !== '-'"> · masuk {{ b.clock }}</template>
                <template v-if="b.latenessLabel && b.lateMinutes > 30"> · {{ b.latenessLabel }}</template>
                <template v-if="b.corrected"> · dikoreksi BPH</template>
              </span>
            </span>

            <span class="flex shrink-0 items-center gap-2">
              <span v-if="b.status" class="ds-badge" :class="STATUS_UI[b.status]!.cls">
                {{ STATUS_UI[b.status]!.label }}
              </span>
              <span v-else class="ds-badge bg-canvas text-text-muted">Belum tercatat</span>

              <span class="w-12 text-right text-caption font-bold tabular-nums text-text-primary">
                <template v-if="b.points !== null">{{ fmtPoints(b.points) }}</template>
                <template v-else>—</template>
              </span>

              <PencilLine :size="14" :stroke-width="2.2" class="text-text-muted" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      <!-- Pengajuan izin -->
      <template v-if="data.leaves.length">
        <h2 class="mb-2 text-body font-semibold text-text-primary">Pengajuan Izin</h2>
        <section class="ds-card mb-2 overflow-hidden" style="border-radius:22px">
          <div class="divide-y divide-hairline">
            <div v-for="l in data.leaves" :key="l.id" class="px-4 py-3">
              <div class="flex items-start justify-between gap-3">
                <span class="min-w-0">
                  <span class="block text-caption font-semibold text-text-primary truncate">{{ l.eventTitle }}</span>
                  <span class="block text-[11px] text-text-muted">
                    {{ l.dateLabel }} · {{ JENIS_IZIN[l.leaveType] ?? l.leaveType }}
                  </span>
                </span>
                <span class="ds-badge shrink-0" :class="l.approvalStatus === 'APPROVED'
                  ? 'bg-tint text-emerald-deep'
                  : l.approvalStatus === 'REJECTED' ? 'bg-coral-tint text-coral-ink' : 'bg-amber-tint text-amber-ink'">
                  {{ l.approvalStatus === 'APPROVED' ? 'Disetujui' : l.approvalStatus === 'REJECTED' ? 'Ditolak' : 'Menunggu' }}
                </span>
              </div>

              <p class="mt-1.5 text-[11px] leading-relaxed text-text-muted">{{ l.reason }}</p>

              <!-- Catatan peninjau, bila BPH menuliskannya saat menyetujui atau menolak -->
              <p
                v-if="l.reviewNote && !l.grantedByBph"
                class="mt-1.5 border-l-2 border-hairline pl-2.5 text-[11px] text-text-muted"
              >
                Catatan peninjau: {{ l.reviewNote }}
              </p>

              <!--
                Hanya ada dua asal perizinan, dan keduanya ditampilkan apa
                adanya: diizinkan pengelola (lewat koreksi presensi, memang
                tidak melewati pengajuan bersurat) atau diajukan beswan
                sendiri. Untuk yang kedua surat selalu wajib, sehingga baris
                tanpa tautan adalah catatan lama yang suratnya masih harus
                ditagih - bukan kategori tersendiri.
              -->
              <div class="mt-2 flex flex-wrap items-center gap-1.5">
                <span
                  v-if="l.grantedByBph"
                  class="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1.5 text-[11px] text-text-muted"
                >
                  <ShieldCheck :size="13" :stroke-width="2.2" class="shrink-0" aria-hidden="true" />
                  Diizinkan pengelola
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1.5 text-[11px] text-text-muted"
                >
                  <UserRound :size="13" :stroke-width="2.2" class="shrink-0" aria-hidden="true" />
                  Diajukan beswan
                </span>

                <a
                  v-if="l.letterUrl"
                  :href="l.letterUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="ds-tap inline-flex max-w-full items-center gap-1.5 rounded-full bg-tint px-3 py-1.5 text-[11px] font-semibold text-emerald-deep"
                >
                  <FileText :size="13" :stroke-width="2.2" class="shrink-0" aria-hidden="true" />
                  <span class="truncate">Buka surat izin</span>
                  <ExternalLink :size="12" :stroke-width="2.2" class="shrink-0 opacity-70" aria-hidden="true" />
                </a>
                <span
                  v-else-if="!l.grantedByBph"
                  class="inline-flex items-center gap-1.5 rounded-full bg-amber-tint px-3 py-1.5 text-[11px] font-medium text-amber-ink"
                >
                  <AlertTriangle :size="13" :stroke-width="2.2" class="shrink-0" aria-hidden="true" />
                  Surat belum dilampirkan
                </span>
              </div>
            </div>
          </div>
        </section>
      </template>
    </template>

    <!-- Formulir koreksi -->
    <UiBottomSheet :open="sheet" title="Betulkan Catatan Presensi" @close="sheet = false">
      <form v-if="target" class="space-y-4" @submit.prevent="simpan">
        <div class="rounded-2xl bg-canvas px-4 py-3">
          <p class="text-caption font-semibold text-text-primary">{{ target.title }}</p>
          <p class="text-[11px] text-text-muted">
            {{ target.dateLabel }} · mulai {{ target.startTime }} WITA ·
            poin penuh +{{ target.basePoints }} ·
            <!--
              Potongan alfa tidak pernah dikenakan kepada anggota Community
              Development, jadi menuliskan angkanya di sini hanya menjanjikan
              hukuman yang tidak akan terjadi.
            -->
            <template v-if="data?.profile.isComdev">alfa 0 (Community Development)</template>
            <template v-else>alfa {{ target.alfaPenalty }}</template>
          </p>
        </div>

        <div>
          <span class="mb-1.5 block text-caption font-semibold text-text-primary">Status Kehadiran</span>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="s in (['HADIR', 'IZIN', 'ALFA'] as const)"
              :key="s"
              type="button"
              class="ds-tap rounded-2xl px-3 py-2.5 text-caption font-semibold"
              :class="form.status === s ? 'bg-ink text-white' : 'bg-canvas text-text-primary'"
              @click="form.status = s"
            >{{ STATUS_UI[s]!.label }}</button>
          </div>
        </div>

        <template v-if="form.status === 'HADIR'">
          <div>
            <label for="jam" class="mb-1.5 block text-caption font-semibold text-text-primary">
              Jam datang sebenarnya
            </label>
            <input id="jam" v-model="form.arrivedAt" type="time" class="ds-input">
            <p class="mt-1 text-[11px] leading-snug text-text-muted">
              Tercatat sebagai bukti. Poinnya diatur di bawah.
            </p>
          </div>

          <div>
            <span class="mb-1.5 block text-caption font-semibold text-text-primary">
              Poin keaktifan (Pasal 13 Ayat 3)
            </span>
            <!--
              Daftarnya sengaja hanya berisi tiga besaran yang dikenal Pedoman
              ditambah pilihan ikut jam datang. Kolom angka bebas akan membuat
              poin menjadi kebijaksanaan perorangan, bukan penerapan aturan.
            -->
            <div class="space-y-1.5">
              <button
                v-for="t in POINT_TIERS"
                :key="t.code"
                type="button"
                class="ds-tap flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left"
                :class="form.pointsTier === t.code ? 'bg-ink text-white' : 'bg-canvas text-text-primary'"
                :aria-pressed="form.pointsTier === t.code"
                @click="form.pointsTier = t.code"
              >
                <span class="min-w-0 flex-1">
                  <span class="block text-caption font-semibold">{{ t.label }}</span>
                  <span
                    class="block text-[11px] leading-snug"
                    :class="form.pointsTier === t.code ? 'text-white/70' : 'text-text-muted'"
                  >{{ t.pasal }} · {{ t.hint }}</span>
                </span>
                <span class="shrink-0 text-body font-semibold tabular-nums">
                  +{{ fmtPoints(poinTingkat(t.code)) }}
                </span>
              </button>
            </div>
          </div>

          <label class="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
            <span class="min-w-0">
              <span class="block text-caption font-semibold text-text-primary">Tidak mengikuti sampai tuntas</span>
              <span class="block text-[11px] text-text-muted">Ayat 4: poin di atas dipotong setengah</span>
            </span>
            <input v-model="form.isIncomplete" type="checkbox" class="h-5 w-5 shrink-0 accent-[#047857]">
          </label>

          <label v-if="form.isIncomplete" class="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
            <span class="min-w-0">
              <span class="block text-caption font-semibold text-text-primary">Ada bukti darurat terverifikasi</span>
              <span class="block text-[11px] text-text-muted">Poin dikembalikan penuh</span>
            </span>
            <input v-model="form.emergencyExempt" type="checkbox" class="h-5 w-5 shrink-0 accent-[#047857]">
          </label>
        </template>

        <!-- Akibat koreksi ditampilkan sebelum disimpan, bukan sesudahnya. -->
        <div class="flex items-center justify-between gap-3 rounded-2xl bg-tint px-4 py-3">
          <span class="min-w-0">
            <span class="block text-caption font-semibold text-emerald-deep">Poin yang akan tersimpan</span>
            <span class="block text-[11px] leading-snug text-emerald-deep/80">{{ dasarPoin }}</span>
          </span>
          <span class="shrink-0 text-h1 font-bold tabular-nums text-emerald-deep">
            {{ poinAkhir > 0 ? '+' : '' }}{{ fmtPoints(poinAkhir) }}
          </span>
        </div>

        <div>
          <label for="alasan" class="mb-1.5 block text-caption font-semibold text-text-primary">
            Alasan koreksi <span class="text-coral-ink">*</span>
          </label>
          <textarea
            id="alasan"
            v-model="form.reason"
            rows="3"
            required
            minlength="5"
            placeholder="Contoh: beswan hadir namun QR tidak terbaca, dikonfirmasi panitia lapangan."
            class="ds-input resize-none"
          />
          <p class="mt-1 text-[11px] text-text-muted">
            Tersimpan bersama namamu dan waktu koreksi, karena status presensi ikut menentukan
            rekomendasi Surat Peringatan ke Yayasan.
          </p>
        </div>

        <button type="submit" class="ds-btn-dark ds-tap w-full" :disabled="saving || form.reason.trim().length < 5">
          <CheckCircle2 :size="17" :stroke-width="2.2" aria-hidden="true" />
          {{ saving ? 'Menyimpan…' : 'Simpan Koreksi' }}
        </button>
      </form>
    </UiBottomSheet>
  </UiScreen>
</template>
