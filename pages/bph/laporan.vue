<script setup lang="ts">
import { FileSpreadsheet, FileText, Table2, Download, Printer, BadgeCheck, ChevronRight, Sprout } from 'lucide-vue-next'

useHead({ title: 'Laporan Yayasan KSE · BPH PSKSE UNSRAT' })

const quarter = useState<string>('bph:quarter', () => 'ALL')

const QUARTERS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'TW1', label: 'TW 1' },
  { value: 'TW2', label: 'TW 2' },
  { value: 'TW3', label: 'TW 3' },
  { value: 'TW4', label: 'TW 4' },
]

const { data: report, pending, error, refresh } = await useFetch('/api/bph/report', {
  query: { quarter },
  lazy: true,
  getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
})
onMounted(() => {
  if (report.value) refresh()
})

const EXPORTS = [
  { format: 'xlsx', label: 'Excel (.xlsx)', desc: 'Rekap matriks tiap kegiatan & ringkasan', icon: Table2, dark: false },
  { format: 'docx', label: 'Word (.docx)', desc: 'Siap cetak & tanda tangan', icon: FileText, dark: true },
  { format: 'csv', label: 'CSV Lampiran', desc: 'Lampiran persentase keaktifan', icon: FileSpreadsheet, dark: false },
] as const

function download(format: string) {
  window.location.href = `/api/bph/export?format=${format}&quarter=${quarter.value}`
}

const STATUS_COLOR: Record<string, string> = {
  HIJAU: '#111111', KUNING: '#B45309', MERAH: '#C2410C',
}
const BAR_COLOR: Record<string, string> = {
  HIJAU: '#A3F752', KUNING: '#B45309', MERAH: '#C2410C',
}

const num = (v: number | string) => (typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')) || 0)

/*
 * Tautan ke berkas beswan di portal Kelola Beswan. Triwulan yang sedang
 * dilihat ikut dibawa supaya rincian poinnya memakai periode yang sama dengan
 * baris yang baru saja diketuk, dan `dari` dipakai halaman tujuan untuk
 * memulangkan tombol kembali ke laporan ini, bukan ke daftar Kelola Beswan.
 */
const berkas = (userId: string) => ({
  path: `/bph/beswan/${userId}`,
  query: { dari: 'laporan', quarter: quarter.value },
})

// Urutkan lampiran sebagai peringkat keaktifan (persentase tertinggi -> poin tertinggi -> alfa terendah)
function peringkat(list: NonNullable<typeof report.value>['appendix']) {
  return [...list].sort((a, b) => (b.persen - a.persen) || (num(b.poin) - num(a.poin)) || (a.alfa - b.alfa))
}

/*
 * Papan peringkat dipisah dua. COMDEV dibebaskan dari potongan poin dan dari
 * hitungan SP, jadi mengurutkan mereka bersama beswan lain membandingkan dua
 * hal yang aturannya berbeda. Lampiran yang dikirim ke Yayasan TIDAK dipisah -
 * di sana seluruh 63 beswan tetap satu daftar.
 */
const rankedAppendix = computed(() => peringkat((report.value?.appendix ?? []).filter(a => !a.isComdev)))
const rankedComdev = computed(() => peringkat((report.value?.appendix ?? []).filter(a => a.isComdev)))
</script>

<template>
  <UiScreen>
    <UiScreenHeader
      title="Laporan Yayasan KSE"
      subtitle="Laporan Observasi & Rekomendasi Paguyuban"
      back="/bph"
    />

    <UiSegmentedFilter v-model="quarter" :options="QUARTERS" class="mb-4" />

    <UiErrorState
      v-if="error"
      :error="error"
      what="draf Laporan Observasi"
      :retrying="pending"
      class="mb-4"
      @retry="refresh()"
    />

    <!-- Identitas laporan (kartu gelap matte kompak) -->
    <section v-if="report" class="ds-rise mb-3.5 overflow-hidden bg-ink p-4 text-white" style="border-radius:24px">
      <h2 class="text-[17px] font-bold leading-snug text-white">{{ report.identity.judul }}</h2>
      <p class="mt-1 text-caption text-white/70">
        {{ report.identity.paguyuban }} · {{ report.identity.universitas }}
      </p>
      <p class="mt-2 inline-flex items-center gap-1.5 text-caption font-medium text-[#A3F752]">
        <BadgeCheck :size="13" :stroke-width="2.2" aria-hidden="true" />
        Data diambil langsung dari catatan presensi.
      </p>

      <dl class="mt-3.5 grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
        <div>
          <dt class="text-[11px] text-white/60">Periode</dt>
          <dd class="text-body font-semibold text-white">{{ report.identity.triwulan }}</dd>
        </div>
        <div>
          <dt class="text-[11px] text-white/60">Rentang</dt>
          <dd class="text-caption font-semibold text-white">{{ report.identity.rentang }}</dd>
        </div>
        <div>
          <dt class="text-[11px] text-white/60">Beswan Aktif</dt>
          <dd class="text-body font-semibold text-white tabular-nums">{{ report.identity.totalBeswan }}</dd>
        </div>
        <div>
          <dt class="text-[11px] text-white/60">Kegiatan Terlaksana</dt>
          <dd class="text-body font-semibold text-white tabular-nums">{{ report.identity.totalKegiatan }}</dd>
        </div>
      </dl>
    </section>

    <!-- Ekspor satu klik (satu daftar bersih tanpa lingkaran warna-warni) -->
    <h2 class="mb-2 text-body font-semibold text-text-primary">Ekspor Laporan</h2>
    <div class="ds-card mb-4 divide-y divide-hairline overflow-hidden" style="border-radius:22px">
      <button
        v-for="x in EXPORTS"
        :key="x.format"
        type="button"
        class="ds-tap flex w-full items-center gap-3.5 px-4 py-3 text-left"
        @click="download(x.format)"
      >
        <component :is="x.icon" :size="18" :stroke-width="1.9" class="shrink-0 text-ink" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block text-body font-semibold text-text-primary">{{ x.label }}</span>
          <span class="block text-caption text-text-muted">{{ x.desc }}</span>
        </span>
        <Download :size="16" :stroke-width="2" class="shrink-0 text-text-muted" aria-hidden="true" />
      </button>

      <button type="button" class="ds-tap flex w-full items-center gap-3.5 px-4 py-3 text-left" @click="$router.push('/bph/cetak')">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#A3F752] text-[#111111]">
          <Printer :size="16" :stroke-width="2" aria-hidden="true" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-body font-semibold text-[#111111]">Pratinjau Cetak / PDF</span>
          <span class="block text-caption text-text-muted">Tata letak siap cetak A4</span>
        </span>
      </button>
    </div>

    <!-- Rekap status keaktifan -->
    <section v-if="report" class="ds-card mb-4 p-4">
      <h3 class="mb-3 text-h2 font-semibold text-text-primary">Rekap Status Keaktifan</h3>
      <div class="space-y-2.5">
        <div v-for="c in report.classification" :key="c.status" class="flex items-center gap-3">
          <span class="w-16 shrink-0">
            <span
              class="inline-block rounded-full px-2 py-0.5 text-[11px] font-bold"
              :style="c.status === 'HIJAU' ? { backgroundColor: '#A3F752', color: '#111111' } : { color: STATUS_COLOR[c.status] }"
            >{{ c.status }}</span>
          </span>
          <div class="h-2.5 flex-1 overflow-hidden rounded-full bg-canvas">
            <div
              class="h-full rounded-full transition-all duration-500"
              :style="{ width: `${c.persenDariTotal}%`, backgroundColor: BAR_COLOR[c.status] }"
            />
          </div>
          <span class="w-20 shrink-0 text-right text-caption text-text-muted tabular-nums">
            {{ c.jumlah }} · {{ c.persenDariTotal }}%
          </span>
        </div>
      </div>
    </section>

    <!-- Rekomendasi SP -->
    <section v-if="report?.spRecommendations?.length" class="ds-card mb-3.5 overflow-hidden" style="border-radius:22px">
      <h3 class="px-4 pt-3.5 pb-2 text-body font-semibold text-text-primary">Rekomendasi Surat Peringatan</h3>
      <div class="divide-y divide-hairline">
        <NuxtLink
          v-for="s in report.spRecommendations"
          :key="s.noReg"
          :to="berkas(s.userId)"
          class="ds-tap flex items-center gap-3 px-4 py-2.5"
        >
          <span class="min-w-0 flex-1">
            <span class="block text-caption font-semibold text-text-primary truncate">{{ s.nama }}</span>
            <span class="block text-[11px] text-text-muted">{{ s.noReg }} · {{ s.alfa }}× alfa · {{ s.persen }}%</span>
          </span>
          <span class="shrink-0 text-caption font-bold" style="color:#C2410C">{{ s.tingkat }}</span>
          <ChevronRight :size="15" :stroke-width="2.2" class="-ml-1 shrink-0 text-text-muted" aria-hidden="true" />
        </NuxtLink>
      </div>
    </section>

    <!-- Peringkat Keaktifan Beswan (diurutkan dari persentase & poin tertinggi) -->
    <section v-if="report" class="ds-card mb-2 overflow-hidden" style="border-radius:22px">
      <div class="px-4 pt-4 pb-2.5">
        <h3 class="text-body font-semibold text-text-primary">Peringkat Keaktifan</h3>
        <p class="text-[11px] text-text-muted">
          {{ rankedAppendix.length }} beswan · urut persentase &amp; poin tertinggi · di luar COMDEV
        </p>
      </div>

      <div class="divide-y divide-hairline">
        <NuxtLink
          v-for="(a, idx) in rankedAppendix"
          :key="a.noReg"
          :to="berkas(a.userId)"
          class="ds-tap flex items-center gap-3 px-4 py-2.5"
        >
          <span
            class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption tabular-nums"
            :class="idx < 3 ? 'bg-[#A3F752] font-extrabold text-[#111111]' : 'font-medium text-text-muted'"
          >{{ idx + 1 }}</span>

          <span class="min-w-0 flex-1">
            <span class="block text-caption font-semibold text-text-primary truncate">{{ a.nama }}</span>
            <span class="block text-[11px] text-text-muted">
              {{ a.noReg }} · {{ a.hadir }}H {{ a.izin }}I {{ a.alfa }}A · {{ a.poin }} pt
            </span>
          </span>

          <span
            class="shrink-0 text-caption font-bold tabular-nums"
            :style="{ color: STATUS_COLOR[a.klasifikasi] }"
          >{{ String(a.persen).replace('.', ',') }}%</span>
          <ChevronRight :size="15" :stroke-width="2.2" class="-ml-1 shrink-0 text-text-muted" aria-hidden="true" />
        </NuxtLink>
      </div>
    </section>

    <!-- Papan peringkat COMDEV, terpisah karena aturannya berbeda -->
    <section v-if="rankedComdev.length" class="ds-card mb-2 overflow-hidden" style="border-radius:22px">
      <div class="px-4 pt-4 pb-2.5">
        <h3 class="flex items-center gap-1.5 text-body font-semibold text-text-primary">
          <Sprout :size="16" :stroke-width="2.2" class="text-emerald-deep" aria-hidden="true" />
          Community Development
        </h3>
        <p class="text-[11px] text-text-muted">
          {{ rankedComdev.length }} anggota · dibebaskan dari potongan poin, hitungan SP, dan kuota izin
        </p>
      </div>

      <div class="divide-y divide-hairline">
        <NuxtLink
          v-for="(a, idx) in rankedComdev"
          :key="a.noReg"
          :to="berkas(a.userId)"
          class="ds-tap flex items-center gap-3 px-4 py-2.5"
        >
          <span
            class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption tabular-nums"
            :class="idx < 3 ? 'bg-[#A3F752] font-extrabold text-[#111111]' : 'font-medium text-text-muted'"
          >{{ idx + 1 }}</span>

          <span class="min-w-0 flex-1">
            <span class="block text-caption font-semibold text-text-primary truncate">{{ a.nama }}</span>
            <span class="block text-[11px] text-text-muted">
              {{ a.noReg }} · {{ a.hadir }}H {{ a.izin }}I {{ a.alfa }}A · {{ a.poin }} pt
            </span>
          </span>

          <span
            class="shrink-0 text-caption font-bold tabular-nums"
            :style="{ color: STATUS_COLOR[a.klasifikasi] }"
          >{{ String(a.persen).replace('.', ',') }}%</span>
          <ChevronRight :size="15" :stroke-width="2.2" class="-ml-1 shrink-0 text-text-muted" aria-hidden="true" />
        </NuxtLink>
      </div>

      <p class="border-t border-hairline px-4 py-2.5 text-[11px] text-text-muted">
        Lampiran yang dikirim ke Yayasan tetap memuat seluruh beswan dalam satu daftar; pemisahan ini
        hanya berlaku di layar.
      </p>
    </section>

    <p v-if="pending && !report" class="py-6 text-center text-body text-text-muted">Menyiapkan laporan…</p>

  </UiScreen>
</template>
