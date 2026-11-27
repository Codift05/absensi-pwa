<script setup lang="ts">
import {
  Users, ShieldAlert, CalendarPlus, MonitorPlay, FileSpreadsheet, ChevronRight,
  CheckCircle2, UserRound, Download, Radar, ArrowLeftRight,
} from 'lucide-vue-next'
import { fmtPercent } from '~/utils/format'

useHead({ title: 'Dashboard BPH · PSKSE UNSRAT' })

const quarter = useState<string>('bph:quarter', () => 'ALL')
const { data, refresh, pending, error } = await useFetch('/api/bph/dashboard', {
  query: { quarter },
  lazy: false,
})

const cls = computed(() => data.value?.classification)
const chartItems = computed(() =>
  (data.value?.chart ?? []).map(c => ({ label: c.label, value: c.percent, caption: `${c.title} · ${c.hadir} hadir` })),
)

const quarterOptions = computed(() =>
  (data.value?.quarters ?? []).map(q => ({ value: q.key, label: q.short })),
)

const STATUS_CARDS = [
  { key: 'HIJAU', label: 'HIJAU', desc: '≥ 70%', bg: '#D1FAE5', fg: '#047857' },
  { key: 'KUNING', label: 'KUNING', desc: '40–69,9%', bg: '#FEF3C7', fg: '#B45309' },
  { key: 'MERAH', label: 'MERAH', desc: '< 40%', bg: '#FFEDD5', fg: '#C2410C' },
] as const
</script>

<template>
  <UiScreen>
    <!-- Switcher Mode BPH -->
    <div class="pt-5 pb-4">
      <div class="flex items-center gap-1 rounded-full bg-surface p-1">
        <NuxtLink
          to="/"
          class="ds-tap flex min-h-[44px] flex-1 items-center justify-center rounded-full text-caption font-semibold text-text-muted"
        >
          <UserRound :size="14" :stroke-width="2.2" class="mr-1 inline" /> Beswan Pribadi
        </NuxtLink>
        <span class="ds-tap flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-ink text-caption font-semibold text-white">
          <ArrowLeftRight :size="14" :stroke-width="2.2" class="mr-1 inline" /> Kelola Paguyuban
        </span>
      </div>
    </div>

    <h1 class="text-h1 font-bold text-text-primary">Dashboard BPH</h1>
    <p class="mb-4 text-caption text-text-muted">
      Monitoring keaktifan beswan · {{ data?.period?.label ?? '-' }}
    </p>

    <!-- Filter triwulan -->
    <UiSegmentedFilter v-model="quarter" :options="quarterOptions" class="mb-4" />

    <UiErrorState
      v-if="error"
      :error="error"
      what="rekap keaktifan paguyuban"
      :retrying="pending"
      class="mb-4"
      @retry="refresh()"
    />

    <template v-else>
    <!-- Kartu klasifikasi -->
    <section class="ds-rise mb-4 grid grid-cols-3 gap-2.5">
      <div
        v-for="s in STATUS_CARDS"
        :key="s.key"
        class="ds-card p-3 text-center"
      >
        <span
          class="ds-icon-pill mx-auto mb-2"
          :style="{ backgroundColor: s.bg, color: s.fg }"
        ><Users :size="18" :stroke-width="2" /></span>
        <p class="text-hero font-extrabold tabular-nums" :style="{ color: s.fg }">
          {{ cls?.[s.key] ?? 0 }}
        </p>
        <p class="text-caption font-semibold text-text-primary">{{ s.label }}</p>
        <p class="text-caption text-text-muted">{{ s.desc }}</p>
      </div>
    </section>

    <div class="ds-card mb-4 flex items-center justify-between gap-3 p-4">
      <div>
        <p class="text-caption text-text-muted">Total beswan aktif tervalidasi</p>
        <p class="text-h1 font-bold text-text-primary tabular-nums">
          {{ cls?.total ?? 0 }} <span class="text-body font-medium text-text-muted">orang</span>
        </p>
      </div>
      <div class="text-right">
        <p class="text-caption text-text-muted">Kegiatan terlaksana</p>
        <p class="text-h1 font-bold text-text-primary tabular-nums">{{ data?.totalEvents ?? 0 }}</p>
      </div>
    </div>

    <!-- Grafik batang kehadiran -->
    <section class="ds-card mb-4 p-4">
      <h2 class="text-h2 font-semibold text-text-primary">Kehadiran per Kegiatan</h2>
      <UiRoundedBarChart
        :items="chartItems"
        unit="%"
        empty-text="Grafik muncul setelah kegiatan pertama ditutup."
      />
    </section>

    <!-- Kontrol Cepat BPH -->
    <h2 class="mb-2.5 text-h2 font-semibold text-text-primary">Kontrol Cepat</h2>

    <div class="mb-4 space-y-2.5">
      <!-- Layar proyektor untuk agenda yang dibuka -->
      <NuxtLink
        v-for="ev in data?.openEvents ?? []"
        :key="ev.id"
        :to="`/bph/proyektor/${ev.id}`"
        class="ds-card ds-tap flex items-center gap-3 p-3.5"
        style="background-color:#DEF7EC"
      >
        <span class="ds-icon-pill bg-emerald-deep text-white" aria-hidden="true"><MonitorPlay :size="18" :stroke-width="2.2" /></span>
        <span class="min-w-0 flex-1">
          <span class="block text-h2 font-semibold text-text-primary truncate">{{ ev.title }}</span>
          <span class="block text-caption text-text-muted">
            Buka Layar Proyektor QR · {{ ev.startTime }} WITA
          </span>
        </span>
        <ChevronRight :size="18" :stroke-width="2.2" class="text-text-muted" />
      </NuxtLink>

      <NuxtLink to="/bph/agenda" class="ds-card ds-tap flex items-center gap-3 p-3.5">
        <span class="ds-icon-pill bg-tint text-emerald-deep" aria-hidden="true"><CalendarPlus :size="18" :stroke-width="2" /></span>
        <span class="min-w-0 flex-1">
          <span class="block text-h2 font-semibold text-text-primary">Manajemen Agenda</span>
          <span class="block text-caption text-text-muted">Buat jadwal, buka &amp; tutup presensi</span>
        </span>
        <ChevronRight :size="18" :stroke-width="2.2" class="text-text-muted" />
      </NuxtLink>

      <NuxtLink to="/bph/verifikasi" class="ds-card ds-tap flex items-center gap-3 p-3.5">
        <span class="ds-icon-pill" style="background:#FEF3C7;color:#B45309" aria-hidden="true">
          <CheckCircle2 :size="18" :stroke-width="2" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-h2 font-semibold text-text-primary">Verifikasi Izin &amp; Poin Proker</span>
          <span class="block text-caption text-text-muted">
            {{ data?.pendingLeaves?.length ?? 0 }} pengajuan menunggu persetujuan
          </span>
        </span>
        <ChevronRight :size="18" :stroke-width="2.2" class="text-text-muted" />
      </NuxtLink>

      <NuxtLink to="/bph/laporan" class="ds-card ds-tap flex items-center gap-3 p-3.5">
        <span class="ds-icon-pill bg-ink text-white" aria-hidden="true"><FileSpreadsheet :size="18" :stroke-width="2" /></span>
        <span class="min-w-0 flex-1">
          <span class="block text-h2 font-semibold text-text-primary">Laporan Yayasan KSE</span>
          <span class="block text-caption text-text-muted">Pratinjau &amp; ekspor satu klik</span>
        </span>
        <Download :size="18" :stroke-width="2.2" class="text-text-muted" />
      </NuxtLink>
    </div>

    <!-- Panel Radar SP -->
    <div class="mb-2.5 flex items-center justify-between">
      <h2 class="text-h2 font-semibold text-text-primary">Radar Surat Peringatan</h2>
      <NuxtLink to="/bph/radar" class="inline-flex min-h-[44px] items-center text-caption font-semibold text-emerald-deep">Lihat semua</NuxtLink>
    </div>

    <div v-if="data?.spRadar?.length" class="space-y-2.5">
      <div
        v-for="r in data.spRadar.slice(0, 5)"
        :key="r.userId"
        class="ds-card flex items-center gap-3 p-3.5"
        style="border-radius:18px"
      >
        <span
          class="ds-icon-pill"
          :style="{
            backgroundColor: r.spLevel >= 3 ? '#FFEDD5' : r.spLevel === 2 ? '#FEF3C7' : '#FEF9C3',
            color: r.spLevel >= 3 ? '#C2410C' : '#B45309',
          }"
        ><ShieldAlert :size="18" :stroke-width="2.2" /></span>

        <div class="min-w-0 flex-1">
          <p class="text-h2 font-semibold text-text-primary truncate">{{ r.fullName }}</p>
          <p class="text-caption text-text-muted">
            {{ r.noReg }} · {{ r.alfa }}× alfa · {{ fmtPercent(r.attendancePercent) }} keaktifan
          </p>
          <div class="mt-1.5 flex flex-wrap gap-1.5">
            <span class="ds-badge" style="background:#FFEDD5;color:#C2410C">{{ r.spLabel }}</span>
            <span
              class="ds-badge"
              :style="r.isCounseled
                ? 'background:#D1FAE5;color:#047857'
                : 'background:#F3F4F6;color:#4B5563'"
            >{{ r.isCounseled ? 'Sudah dibina' : 'Belum dibina' }}</span>
          </div>
        </div>
      </div>
    </div>

    <UiEmptyState
      v-else
      :icon="Radar"
      illustration="radar"
      title="Radar SP bersih"
      description="Belum ada beswan yang menyentuh ambang batas 3 kali alfa."
    />

    </template>

  </UiScreen>
</template>
