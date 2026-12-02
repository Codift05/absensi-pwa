<script setup lang="ts">
import { ArrowLeftRight, CalendarPlus, CheckCircle2, ChevronRight, Download, FileSpreadsheet, MonitorPlay, Radar, ShieldAlert, UserRound, UsersRound } from 'lucide-vue-next'
import { fmtPercent } from '~/utils/format'

useHead({ title: 'Dashboard BPH · PSKSE UNSRAT' })

const quarter = useState<string>('bph:quarter', () => 'ALL')
const { data, refresh, pending, error } = await useFetch('/api/bph/dashboard', {
  query: { quarter },
  lazy: true,
  getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
})
onMounted(() => {
  if (data.value) refresh()
})

const cls = computed(() => data.value?.classification)
const chartItems = computed(() =>
  (data.value?.chart ?? []).map(c => ({ label: c.label, value: c.percent, caption: `${c.title} · ${c.hadir} hadir` })),
)

const quarterOptions = computed(() =>
  (data.value?.quarters ?? []).map(q => ({ value: q.key, label: q.short })),
)

const STATUS_CARDS = [
  { key: 'HIJAU', label: 'HIJAU', desc: '≥ 70%', bg: '#A3F752', fg: '#111111' },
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
    <!-- Kartu klasifikasi menyatu (1 kartu 3-kolom, tanpa 3 ikon lingkaran berulang) -->
    <section class="ds-rise ds-card mb-3.5 overflow-hidden" style="animation-delay:40ms">
      <div class="grid grid-cols-3 divide-x divide-hairline py-4 text-center">
        <div v-for="s in STATUS_CARDS" :key="s.key" class="px-2">
          <p class="text-[26px] font-extrabold leading-none tabular-nums" :style="{ color: s.fg }">
            {{ cls?.[s.key] ?? 0 }}
          </p>
          <p class="mt-1.5">
            <span
              class="inline-block rounded-full px-2 py-0.5 text-[11px] font-bold"
              :style="s.key === 'HIJAU' ? { backgroundColor: '#A3F752', color: '#111111' } : { color: '#111827' }"
            >{{ s.label }}</span>
          </p>
          <p class="mt-0.5 text-[11px] text-text-muted">{{ s.desc }}</p>
        </div>
      </div>

      <div class="flex items-center justify-between border-t border-hairline px-4 py-2.5 text-caption">
        <span class="text-text-muted">
          Beswan aktif: <strong class="text-text-primary tabular-nums">{{ cls?.total ?? 0 }}</strong>
        </span>
        <span class="text-text-muted">
          Kegiatan: <strong class="text-text-primary tabular-nums">{{ data?.totalEvents ?? 0 }}</strong>
        </span>
      </div>
    </section>

    <!-- Grafik kehadiran modern (kartu gelap matte dengan area chart, selaras dengan Beranda) -->
    <section class="mb-3.5 overflow-hidden bg-ink p-4 text-white" style="border-radius: 22px">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-body font-semibold text-white">Kehadiran per Kegiatan</h2>
          <p class="text-[11px] text-white/60">Persentase beswan hadir tiap sesi</p>
        </div>
      </div>
      <UiRoundedBarChart
        :items="chartItems"
        unit="%"
        variant="area"
        :dark="true"
        empty-text="Grafik muncul setelah kegiatan pertama ditutup."
      />
    </section>

    <!-- Kontrol Cepat BPH (satu daftar bersih tanpa lingkaran warna-warni) -->
    <h2 class="mb-2 text-body font-semibold text-text-primary">Kontrol Cepat</h2>

    <div class="ds-card mb-4 divide-y divide-hairline overflow-hidden" style="border-radius:22px">
      <!-- Layar proyektor untuk agenda yang dibuka -->
      <NuxtLink
        v-for="ev in data?.openEvents ?? []"
        :key="ev.id"
        :to="`/bph/proyektor/${ev.id}`"
        class="ds-tap flex items-center gap-3.5 px-4 py-3.5"
      >
        <MonitorPlay :size="18" :stroke-width="2" class="shrink-0 text-emerald-deep" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block text-body font-semibold text-text-primary truncate">{{ ev.title }}</span>
          <span class="block text-caption text-emerald-deep">
            Layar Proyektor QR · {{ ev.startTime }} WITA
          </span>
        </span>
        <ChevronRight :size="16" :stroke-width="2" class="shrink-0 text-text-muted" />
      </NuxtLink>

      <NuxtLink to="/bph/beswan" class="ds-tap flex items-center gap-3.5 px-4 py-3.5">
        <UsersRound :size="18" :stroke-width="2" class="shrink-0 text-text-muted" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block text-body font-semibold text-text-primary">Kelola Beswan</span>
          <span class="block text-caption text-text-muted">Lihat riwayat & betulkan catatan presensi</span>
        </span>
        <ChevronRight :size="16" :stroke-width="2.2" class="shrink-0 text-text-muted" aria-hidden="true" />
      </NuxtLink>

      <NuxtLink to="/bph/agenda" class="ds-tap flex items-center gap-3.5 px-4 py-3.5">
        <CalendarPlus :size="18" :stroke-width="1.9" class="shrink-0 text-ink" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block text-body font-semibold text-text-primary">Manajemen Agenda</span>
          <span class="block text-caption text-text-muted">Buat jadwal, buka &amp; tutup presensi</span>
        </span>
        <ChevronRight :size="16" :stroke-width="2" class="shrink-0 text-text-muted" />
      </NuxtLink>

      <NuxtLink to="/bph/verifikasi" class="ds-tap flex items-center gap-3.5 px-4 py-3.5">
        <CheckCircle2 :size="18" :stroke-width="1.9" class="shrink-0 text-ink" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block text-body font-semibold text-text-primary">Verifikasi Izin &amp; Poin Proker</span>
          <span class="block text-caption text-text-muted">
            {{ data?.pendingLeaves?.length ?? 0 }} pengajuan menunggu persetujuan
          </span>
        </span>
        <ChevronRight :size="16" :stroke-width="2" class="shrink-0 text-text-muted" />
      </NuxtLink>

      <NuxtLink to="/bph/laporan" class="ds-tap flex items-center gap-3.5 px-4 py-3.5">
        <FileSpreadsheet :size="18" :stroke-width="1.9" class="shrink-0 text-ink" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="block text-body font-semibold text-text-primary">Laporan Yayasan KSE</span>
          <span class="block text-caption text-text-muted">Pratinjau &amp; ekspor satu klik</span>
        </span>
        <Download :size="16" :stroke-width="2" class="shrink-0 text-text-muted" />
      </NuxtLink>
    </div>

    <!-- Panel Radar SP -->
    <div class="mb-2 flex items-center justify-between">
      <h2 class="text-body font-semibold text-text-primary">Radar Surat Peringatan</h2>
      <NuxtLink to="/bph/radar" class="inline-flex min-h-[36px] items-center text-caption font-semibold text-ink">
        Lihat semua <ChevronRight :size="15" :stroke-width="2" class="text-text-muted" />
      </NuxtLink>
    </div>

    <div v-if="data?.spRadar?.length" class="ds-card divide-y divide-hairline overflow-hidden" style="border-radius:22px">
      <div
        v-for="r in data.spRadar.slice(0, 5)"
        :key="r.userId"
        class="flex items-center gap-3.5 px-4 py-3.5"
      >
        <ShieldAlert
          :size="18"
          :stroke-width="2"
          class="shrink-0"
          :style="{ color: r.spLevel >= 3 ? '#C2410C' : '#B45309' }"
          aria-hidden="true"
        />

        <div class="min-w-0 flex-1">
          <p class="text-body font-semibold text-text-primary truncate">{{ r.fullName }}</p>
          <p class="text-caption text-text-muted">
            {{ r.noReg }} · {{ r.alfa }}× alfa · {{ fmtPercent(r.attendancePercent) }}
          </p>
        </div>

        <div class="shrink-0 text-right">
          <p class="text-caption font-bold" style="color:#C2410C">{{ r.spLabel }}</p>
          <p class="text-[11px]" :class="r.isCounseled ? 'text-emerald-deep' : 'text-text-muted'">
            {{ r.isCounseled ? 'Sudah dibina' : 'Belum dibina' }}
          </p>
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
