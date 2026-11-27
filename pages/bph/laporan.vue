<script setup lang="ts">
import { FileSpreadsheet, FileText, Table2, Download, Printer, BadgeCheck } from 'lucide-vue-next'

useHead({ title: 'Laporan Yayasan KSE · BPH PSKSE UNSRAT' })

const quarter = useState<string>('bph:quarter', () => 'ALL')

const QUARTERS = [
  { value: 'ALL', label: 'Semua' },
  { value: 'TW1', label: 'TW 1' },
  { value: 'TW2', label: 'TW 2' },
  { value: 'TW3', label: 'TW 3' },
  { value: 'TW4', label: 'TW 4' },
]

const { data: report, pending, error, refresh } = await useFetch('/api/bph/report', { query: { quarter }, lazy: false })

const EXPORTS = [
  { format: 'xlsx', label: 'Excel (.xlsx)', desc: '6 lembar kerja lengkap', icon: Table2, dark: false },
  { format: 'docx', label: 'Word (.docx)', desc: 'Siap cetak & tanda tangan', icon: FileText, dark: true },
  { format: 'csv', label: 'CSV Lampiran', desc: 'Lampiran persentase keaktifan', icon: FileSpreadsheet, dark: false },
] as const

function download(format: string) {
  window.location.href = `/api/bph/export?format=${format}&quarter=${quarter.value}`
}

const STATUS_COLOR: Record<string, string> = {
  HIJAU: '#047857', KUNING: '#B45309', MERAH: '#C2410C',
}

const num = (v: number | string) => (typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')) || 0)

// Urutkan lampiran sebagai peringkat keaktifan (persentase tertinggi -> poin tertinggi -> alfa terendah)
const rankedAppendix = computed(() => {
  const list = [...(report.value?.appendix ?? [])]
  list.sort((a, b) => (b.persen - a.persen) || (num(b.poin) - num(a.poin)) || (a.alfa - b.alfa))
  return list
})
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

    <!-- Identitas laporan -->
    <section v-if="report" class="ds-rise mb-4 overflow-hidden bg-tint p-5" style="border-radius:28px">
      <h2 class="text-h1 font-bold text-text-primary">{{ report.identity.judul }}</h2>
      <p class="mt-1 text-body text-emerald-deep">
        {{ report.identity.paguyuban }}<br>{{ report.identity.universitas }}
      </p>
      <p class="mt-2 inline-flex items-center gap-1.5 text-caption font-semibold text-emerald-deep">
        <BadgeCheck :size="13" :stroke-width="2.4" aria-hidden="true" />
        Setiap angka di bawah diambil langsung dari catatan presensi.
      </p>

      <dl class="mt-4 grid grid-cols-2 gap-3">
        <div>
          <dt class="text-caption text-emerald-deep">Periode Laporan</dt>
          <dd class="text-h2 font-semibold text-text-primary">{{ report.identity.triwulan }}</dd>
        </div>
        <div>
          <dt class="text-caption text-emerald-deep">Rentang</dt>
          <dd class="text-caption font-semibold text-text-primary">{{ report.identity.rentang }}</dd>
        </div>
        <div>
          <dt class="text-caption text-emerald-deep">Beswan Aktif</dt>
          <dd class="text-h2 font-semibold text-text-primary tabular-nums">{{ report.identity.totalBeswan }}</dd>
        </div>
        <div>
          <dt class="text-caption text-emerald-deep">Kegiatan Terlaksana</dt>
          <dd class="text-h2 font-semibold text-text-primary tabular-nums">{{ report.identity.totalKegiatan }}</dd>
        </div>
      </dl>
    </section>

    <!-- Ekspor satu klik -->
    <h2 class="mb-2.5 text-h2 font-semibold text-text-primary">One-Click Export</h2>
    <div class="mb-5 space-y-2.5">
      <button
        v-for="x in EXPORTS"
        :key="x.format"
        type="button"
        class="ds-card ds-tap flex w-full items-center gap-3 p-3.5 text-left"
        :style="x.dark ? 'background:#18181B' : ''"
        @click="download(x.format)"
      >
        <span
          class="ds-icon-pill"
          :style="x.dark ? 'background:rgba(255,255,255,.14);color:#fff' : 'background:#D1FAE5;color:#047857'"
        ><component :is="x.icon" :size="18" :stroke-width="2" /></span>
        <span class="min-w-0 flex-1">
          <span class="block text-h2 font-semibold" :style="x.dark ? 'color:#fff' : ''">{{ x.label }}</span>
          <span class="block text-caption" :style="x.dark ? 'color:rgba(255,255,255,.65)' : 'color:#6B7280'">
            {{ x.desc }}
          </span>
        </span>
        <Download :size="18" :stroke-width="2.2" :style="x.dark ? 'color:#fff' : 'color:#6B7280'" />
      </button>

      <button type="button" class="ds-btn-ghost ds-tap w-full" @click="$router.push('/bph/cetak')">
        <Printer :size="18" :stroke-width="2.2" /> Pratinjau Cetak / PDF
      </button>
    </div>

    <!-- Rekap status keaktifan -->
    <section v-if="report" class="ds-card mb-4 p-4">
      <h3 class="mb-3 text-h2 font-semibold text-text-primary">Rekap Status Keaktifan</h3>
      <div class="space-y-2.5">
        <div v-for="c in report.classification" :key="c.status" class="flex items-center gap-3">
          <span class="w-16 shrink-0 text-caption font-bold" :style="{ color: STATUS_COLOR[c.status] }">
            {{ c.status }}
          </span>
          <div class="h-2.5 flex-1 overflow-hidden rounded-full bg-canvas">
            <div
              class="h-full rounded-full transition-all duration-500"
              :style="{ width: `${c.persenDariTotal}%`, backgroundColor: STATUS_COLOR[c.status] }"
            />
          </div>
          <span class="w-20 shrink-0 text-right text-caption text-text-muted tabular-nums">
            {{ c.jumlah }} · {{ c.persenDariTotal }}%
          </span>
        </div>
      </div>
    </section>

    <!-- Rekomendasi SP -->
    <section v-if="report?.spRecommendations?.length" class="ds-card mb-4 p-4">
      <h3 class="mb-3 text-h2 font-semibold text-text-primary">Rekomendasi Surat Peringatan</h3>
      <div class="space-y-2">
        <div
          v-for="s in report.spRecommendations"
          :key="s.noReg"
          class="flex items-center gap-3 rounded-2xl bg-canvas px-3 py-2.5"
        >
          <span class="min-w-0 flex-1">
            <span class="block text-caption font-semibold text-text-primary truncate">{{ s.nama }}</span>
            <span class="block text-caption text-text-muted">{{ s.noReg }} · {{ s.alfa }}× alfa · {{ s.persen }}%</span>
          </span>
          <span class="ds-badge shrink-0" style="background:#FFEDD5;color:#C2410C">{{ s.tingkat }}</span>
        </div>
      </div>
    </section>

    <!-- Lampiran keaktifan -->
    <section v-if="report" class="ds-card mb-2 p-4">
      <h3 class="mb-1 text-h2 font-semibold text-text-primary">Lampiran Persentase Keaktifan</h3>
      <p class="mb-3 text-caption text-text-muted">
        {{ report.appendix.length }} beswan aktif, termasuk kelompok Koas dan Profesi.
      </p>

      <div class="space-y-2">
        <div
          v-for="a in report.appendix"
          :key="a.noReg"
          class="flex items-center gap-3 border-b border-hairline pb-2 last:border-0 last:pb-0"
        >
          <span class="w-6 shrink-0 text-caption text-text-muted tabular-nums">{{ a.no }}</span>
          <span class="min-w-0 flex-1">
            <span class="block text-caption font-semibold text-text-primary truncate">{{ a.nama }}</span>
            <span class="block text-caption text-text-muted">
              {{ a.noReg }} · {{ a.hadir }}H {{ a.izin }}I {{ a.alfa }}A · {{ a.poin }} poin
            </span>
          </span>
          <span
            class="ds-badge shrink-0"
            :style="{
              backgroundColor: a.klasifikasi === 'HIJAU' ? '#D1FAE5' : a.klasifikasi === 'KUNING' ? '#FEF3C7' : '#FFEDD5',
              color: STATUS_COLOR[a.klasifikasi],
            }"
          >{{ a.persen }}%</span>
        </div>
      </div>
    </section>

    <p v-if="pending && !report" class="py-6 text-center text-body text-text-muted">Menyiapkan laporan…</p>

  </UiScreen>
</template>
