<script setup lang="ts">
import {
  QrCode, KeyRound, MapPin, Clock, CalendarDays, CheckCircle2,
  LayoutDashboard, ArrowUpRight, ChevronRight, Trophy, PieChart, FileText, ShieldAlert, X,
} from 'lucide-vue-next'
import { fmtPoints, greeting, type ActivityStatus } from '~/utils/format'

useHead({ title: 'Beranda · Portal Presensi PSKSE UNSRAT' })

const { user, isBph } = useAuth()
const { data, refresh, pending, error } = await useFetch('/api/beswan/summary', {
  lazy: true,
  getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
})

const recap = computed(() => data.value?.recap)
const active = computed(() => data.value?.activeEvents?.filter(e => e.myStatus !== 'HADIR') ?? [])

// Sembunyikan kartu "sudah presensi" dari Beranda saja (data tetap utuh di Riwayat)
const DISMISS_KEY = 'pskse:dismissed-done'
const dismissedIds = ref<string[]>([])
const visibleDone = computed(() =>
  (data.value?.activeEvents?.filter(e => e.myStatus === 'HADIR') ?? [])
    .filter(e => !dismissedIds.value.includes(e.id)),
)

function dismissDone(id: string) {
  if (!dismissedIds.value.includes(id)) {
    dismissedIds.value = [...dismissedIds.value, id]
    if (import.meta.client) {
      try { localStorage.setItem(DISMISS_KEY, JSON.stringify(dismissedIds.value)) } catch {}
    }
  }
}

const chartItems = computed(() =>
  (data.value?.chart ?? []).map(c => ({
    label: c.label,
    value: c.poin,
    caption: `${c.hadir} kegiatan dihadiri`,
  })),
)

// Mini bar heights (persentase tinggi 6 batang terakhir) untuk kartu Total Poin
const miniBars = computed(() => {
  const vals = (data.value?.chart ?? []).slice(-6).map(c => Math.max(0, c.poin))
  while (vals.length < 6) vals.unshift(0)
  const max = Math.max(1, ...vals)
  return vals.map(v => Math.max(18, Math.round((v / max) * 100)))
})

const spSub = computed(() => {
  const r = recap.value
  if (!r) return ''
  if (r.spLevel === 0) return `${r.alfa}/3 SP-1`
  return r.spLabel
})

const statusLabel = computed(() => {
  const st = (recap.value?.status ?? 'HIJAU') as ActivityStatus
  return st === 'HIJAU' ? 'Hijau · Aman' : st === 'KUNING' ? 'Kuning · Perhatian' : 'Merah · Kritis'
})

onMounted(() => {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (raw) dismissedIds.value = JSON.parse(raw)
  } catch {}
  if (data.value) refresh()
  document.addEventListener('visibilitychange', onVisible)
})
onUnmounted(() => document.removeEventListener('visibilitychange', onVisible))
function onVisible() {
  if (document.visibilityState === 'visible') refresh()
}
</script>

<template>
  <UiScreen>
    <!-- Header menyatu mulus sampai ke atas status bar tanpa garis putus -->
    <header class="relative -mx-4 -mt-[env(safe-area-inset-top,0px)] px-4 pb-3" style="padding-top: calc(env(safe-area-inset-top, 0px) + 14px); background: radial-gradient(ellipse 90% 80% at 85% 0%, rgba(245, 158, 11, 0.14), transparent 65%), radial-gradient(ellipse 80% 90% at 15% 0%, rgba(16, 185, 129, 0.12), transparent 70%)">
      <div class="flex items-center gap-3">
        <NuxtLink
          to="/profil"
          class="ds-tap block h-[38px] w-[38px] shrink-0 overflow-hidden rounded-full"
          aria-label="Profil Beswan"
        >
          <img
            src="/illustrations/avatar-default.webp"
            alt="Avatar profil"
            width="38"
            height="38"
            decoding="async"
            class="h-full w-full object-cover"
          >
        </NuxtLink>

        <div class="min-w-0 flex-1">
          <p class="text-[11px] text-text-muted leading-tight">{{ greeting() }},</p>
          <h1 class="text-[18px] font-bold leading-snug text-text-primary truncate">
            {{ (user?.fullName ?? '').split(' ')[0] }}
          </h1>
        </div>

        <NuxtLink
          v-if="isBph"
          to="/bph"
          class="ds-tap ds-icon-btn bg-surface text-ink"
          style="width:40px;height:40px"
          aria-label="Buka Dashboard BPH"
          title="Dashboard BPH"
        >
          <LayoutDashboard :size="17" :stroke-width="2" aria-hidden="true" />
        </NuxtLink>
      </div>
    </header>

    <UiErrorState
      v-if="error"
      :error="error"
      what="ringkasan keaktifan kamu"
      :retrying="pending"
      class="mb-4"
      @retry="refresh()"
    />

    <UiLoadingBlock v-else-if="pending && !data" what="ringkasan keaktifan" :rows="2" class="mb-4" />

    <template v-else>
      <!-- Hero Card Mesh Gradient: Agenda Aktif (Presensi Dibuka)

           Presensi adalah aksi utama aplikasi ini, jadi seluruh kartu menjadi
           area sentuhnya (lihat tombol panah di bawah). Tombol panah tetap
           ada sebagai penanda visual, dan tombol PIN diangkat di atas lapisan
           sentuh itu supaya tetap bisa dipilih sendiri. -->
      <section
        v-for="ev in active"
        :key="ev.id"
        class="ds-rise relative mb-3 overflow-hidden p-4 text-white"
        style="border-radius: 24px; background: radial-gradient(circle at 12% 90%, #D97706 0%, transparent 48%), radial-gradient(circle at 88% 12%, #0EA5A4 0%, transparent 55%), linear-gradient(135deg, #065F46 0%, #047857 52%, #0F766E 100%)"
      >
        <div class="flex items-center justify-between">
          <span class="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
            <QrCode :size="16" :stroke-width="2" aria-hidden="true" />
          </span>

          <div class="flex items-center gap-1.5">
            <NuxtLink
              to="/scan?mode=pin"
              class="ds-tap relative z-10 inline-flex h-9 items-center gap-1 rounded-full bg-white/15 px-3 text-caption font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm"
              aria-label="Gunakan PIN 6 Digit"
            >
              <KeyRound :size="13" :stroke-width="2.2" aria-hidden="true" /> PIN
            </NuxtLink>
            <!-- after:inset-0 membentangkan area sentuh tautan ini ke seluruh
                 kartu, sehingga sasarannya jauh lebih besar dari 36px tanpa
                 mengubah tampilan sama sekali. -->
            <NuxtLink
              to="/scan"
              class="ds-tap flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink shadow-sm
                     after:absolute after:inset-0 after:rounded-[24px] after:content-['']"
              aria-label="Scan QR Sekarang"
            >
              <ArrowUpRight :size="16" :stroke-width="2.2" aria-hidden="true" />
            </NuxtLink>
          </div>
        </div>

        <p class="mt-3 text-caption font-medium text-white/80">
          Presensi dibuka · +{{ ev.basePoints }} poin
        </p>
        <h2 class="mt-0.5 text-[18px] font-bold leading-snug text-white">
          {{ ev.title }}
        </h2>

        <div class="mt-3 flex items-end justify-between gap-3">
          <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-white/85">
            <span class="inline-flex items-center gap-1">
              <Clock :size="12" :stroke-width="2" aria-hidden="true" /> {{ ev.startTime.slice(0, 5) }} WITA
            </span>
            <span v-if="ev.location" class="inline-flex items-center gap-1 truncate">
              <MapPin :size="12" :stroke-width="2" aria-hidden="true" /> {{ ev.location }}
            </span>
          </p>

          <div class="flex shrink-0 items-center gap-1" aria-hidden="true">
            <span class="h-1.5 w-1.5 rounded-full bg-white/40" />
            <span class="h-2 w-2 rounded-full bg-white/60" />
            <span class="h-2.5 w-2.5 rounded-full bg-white/80" />
            <span class="h-3 w-3 rounded-full bg-white" />
          </div>
        </div>
      </section>

      <!-- Sudah presensi pada agenda terbuka (tanpa outline & lingkaran, bisa ditutup dari Beranda) -->
      <div
        v-if="visibleDone.length"
        class="ds-card mb-3 divide-y divide-hairline overflow-hidden"
        style="border-radius: 20px"
      >
        <div
          v-for="ev in visibleDone"
          :key="`done-${ev.id}`"
          class="flex items-center gap-3 px-4 py-3"
        >
          <CheckCircle2 :size="18" :stroke-width="2" class="shrink-0 text-emerald-deep" aria-hidden="true" />
          <div class="min-w-0 flex-1">
            <p class="text-body font-semibold text-text-primary truncate">{{ ev.title }}</p>
            <p class="text-caption text-text-muted">
              Presensi tercatat {{ ev.myClock }} WITA · {{ fmtPoints(ev.myPoints ?? 0) }} pt
            </p>
          </div>
          <button
            type="button"
            class="ds-tap flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted hover:text-ink"
            aria-label="Sembunyikan dari beranda"
            title="Sembunyikan (tetap tersimpan di Riwayat)"
            @click="dismissDone(ev.id)"
          >
            <X :size="15" :stroke-width="2.2" />
          </button>
        </div>
      </div>

      <!-- Jika belum ada agenda dibuka, tampilkan Hero Status Kehadiran bergaya mesh gradient -->
      <section
        v-if="!data?.activeEvents?.length && recap"
        class="ds-rise mb-3 overflow-hidden p-4 text-white"
        style="border-radius: 24px; background: radial-gradient(circle at 12% 90%, #D97706 0%, transparent 48%), radial-gradient(circle at 88% 12%, #0EA5A4 0%, transparent 55%), linear-gradient(135deg, #065F46 0%, #047857 52%, #0F766E 100%)"
      >
        <div class="flex items-center justify-between">
          <span class="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
            <CalendarDays :size="16" :stroke-width="2" aria-hidden="true" />
          </span>
          <NuxtLink
            to="/riwayat"
            class="ds-tap flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink shadow-sm"
            aria-label="Lihat Riwayat Presensi"
          >
            <ArrowUpRight :size="16" :stroke-width="2.2" aria-hidden="true" />
          </NuxtLink>
        </div>
        <p class="mt-3 text-caption font-medium text-white/80">Tingkat Kehadiran · {{ statusLabel }}</p>
        <div class="mt-1 flex items-end justify-between gap-3">
          <p class="text-[28px] font-extrabold leading-none tabular-nums">
            {{ fmtPoints(recap.attendancePercent) }}<span class="text-body font-semibold text-white/80">%</span>
          </p>
          <div class="flex items-center gap-1 pb-0.5" aria-hidden="true">
            <span class="h-1.5 w-1.5 rounded-full bg-white/40" />
            <span class="h-2 w-2 rounded-full bg-white/60" />
            <span class="h-2.5 w-2.5 rounded-full bg-white/80" />
            <span class="h-3 w-3 rounded-full bg-white" />
          </div>
        </div>
      </section>

      <!-- Grid 2x2 Kartu Metrik + Mini Visualisasi Data Asli (skala kompak mobile) -->
      <section v-if="recap" class="ds-rise mb-3 grid grid-cols-2 gap-2.5" style="animation-delay:60ms">
        <!-- 1. Total Poin + Mini Bar Sparkline -->
        <NuxtLink to="/riwayat" class="ds-card ds-tap flex flex-col justify-between p-3.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <Trophy :size="16" :stroke-width="1.8" class="shrink-0 text-ink" aria-hidden="true" />
              <span class="text-caption font-medium leading-tight text-text-primary">Total<br>Poin</span>
            </div>
            <ChevronRight :size="14" :stroke-width="2" class="mt-0.5 shrink-0 text-text-muted" aria-hidden="true" />
          </div>

          <div class="mt-3 flex items-end justify-between gap-2">
            <p class="ds-figure">
              <span class="ds-value text-[22px] leading-none">{{ fmtPoints(recap.totalPoints) }}</span>
              <span class="ds-unit">pt</span>
            </p>
            <div class="flex h-5 items-end gap-[2.5px]" aria-hidden="true">
              <span
                v-for="(h, idx) in miniBars"
                :key="idx"
                class="w-[2.5px] rounded-full"
                :class="idx >= 4 ? 'bg-ink' : 'bg-[#CBD5E1]'"
                :style="{ height: `${h}%` }"
              />
            </div>
          </div>
        </NuxtLink>

        <!-- 2. Persentase Hadir + Mini Kurva -->
        <NuxtLink to="/riwayat" class="ds-card ds-tap flex flex-col justify-between p-3.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <PieChart :size="16" :stroke-width="1.8" class="shrink-0 text-ink" aria-hidden="true" />
              <span class="text-caption font-medium leading-tight text-text-primary">Tingkat<br>Hadir</span>
            </div>
            <ChevronRight :size="14" :stroke-width="2" class="mt-0.5 shrink-0 text-text-muted" aria-hidden="true" />
          </div>

          <div class="mt-3 flex items-end justify-between gap-2">
            <p class="ds-figure">
              <span class="ds-value text-[22px] leading-none">{{ fmtPoints(recap.attendancePercent) }}</span>
              <span class="ds-unit-tight">%</span>
            </p>
            <svg width="42" height="20" viewBox="0 0 46 22" fill="none" class="shrink-0" aria-hidden="true">
              <path d="M2 18C9 18 11 7 18 7C25 7 26 16 32 16C38 16 39 4 44 4" stroke="#94A3B8" stroke-width="1.6" stroke-linecap="round" />
              <circle cx="18" cy="7" r="2.2" fill="#18181B" />
              <circle cx="44" cy="4" r="2.5" fill="#047857" />
            </svg>
          </div>
        </NuxtLink>

        <!-- 3. Kuota Izin + 8-Slot Indikator -->
        <NuxtLink to="/izin" class="ds-card ds-tap flex flex-col justify-between p-3.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <FileText :size="16" :stroke-width="1.8" class="shrink-0 text-ink" aria-hidden="true" />
              <span class="text-caption font-medium leading-tight text-text-primary">Kuota<br>Izin</span>
            </div>
            <ChevronRight :size="14" :stroke-width="2" class="mt-0.5 shrink-0 text-text-muted" aria-hidden="true" />
          </div>

          <div class="mt-3 flex items-end justify-between gap-2">
            <p class="ds-figure">
              <span class="ds-value text-[22px] leading-none">{{ recap.leaveUsed }}</span>
              <span class="ds-unit">/{{ recap.leaveQuota }}</span>
            </p>
            <div class="grid grid-cols-4 gap-1 pb-0.5" aria-hidden="true">
              <span
                v-for="i in recap.leaveQuota"
                :key="i"
                class="h-1.5 w-1.5 rounded-full"
                :class="i <= recap.leaveUsed ? 'bg-ink' : 'bg-[#CBD5E1]'"
              />
            </div>
          </div>
        </NuxtLink>

        <!-- 4. Catatan Alfa + 3-Step Radar SP Dots -->
        <NuxtLink to="/riwayat?status=ALFA" class="ds-card ds-tap flex flex-col justify-between p-3.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <ShieldAlert
                :size="16"
                :stroke-width="1.8"
                class="shrink-0"
                :class="recap.spLevel > 0 ? 'text-coral-ink' : 'text-ink'"
                aria-hidden="true"
              />
              <span class="text-caption font-medium leading-tight text-text-primary">Catatan<br>Alfa</span>
            </div>
            <ChevronRight :size="14" :stroke-width="2" class="mt-0.5 shrink-0 text-text-muted" aria-hidden="true" />
          </div>

          <div class="mt-3 flex items-end justify-between gap-2">
            <p class="ds-figure">
              <span class="ds-value text-[22px] leading-none">{{ recap.alfa }}</span>
              <span class="ds-unit">{{ spSub }}</span>
            </p>
            <div class="flex items-center gap-1 pb-0.5" aria-hidden="true">
              <span
                v-for="step in 3"
                :key="step"
                class="h-1.5 w-1.5 rounded-full"
                :class="step <= (recap.alfa % 3 || (recap.alfa > 0 ? 3 : 0)) ? 'bg-coral-ink' : 'bg-[#CBD5E1]'"
              />
            </div>
          </div>
        </NuxtLink>
      </section>

      <!-- Kartu Baris Bawah Penuh -->
      <NuxtLink
        :to="isBph ? '/bph' : '/riwayat'"
        class="ds-card ds-tap mb-3 flex items-center gap-3 px-3.5 py-3"
      >
        <LayoutDashboard v-if="isBph" :size="18" :stroke-width="1.8" class="shrink-0 text-ink" aria-hidden="true" />
        <CheckCircle2 v-else :size="18" :stroke-width="1.8" class="shrink-0 text-emerald-deep" aria-hidden="true" />

        <div class="min-w-0 flex-1">
          <p class="text-body font-semibold text-text-primary truncate">
            {{ isBph ? 'Kelola Paguyuban (BPH)' : statusLabel }}
          </p>
          <p class="text-caption text-text-muted truncate">
            {{ isBph ? 'Dashboard BPH, agenda, verifikasi & laporan' : `${recap?.hadir ?? 0} hadir dari ${recap?.totalEvents ?? 0} kegiatan` }}
          </p>
        </div>

        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white" aria-hidden="true">
          <ArrowUpRight :size="16" :stroke-width="2.2" />
        </span>
      </NuxtLink>

      <!-- Grafik Perolehan Poin (kartu gelap matte minimalis, tanpa glow) -->
      <section class="mb-3.5 overflow-hidden bg-ink p-4 text-white" style="border-radius: 24px">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-body font-semibold text-white">Perolehan Poin</h2>
            <p class="text-caption text-white/60">Akumulasi per bulan</p>
          </div>
          <NuxtLink
            to="/riwayat"
            class="ds-tap inline-flex min-h-[36px] items-center gap-0.5 text-caption font-semibold text-white/80 hover:text-white"
          >
            Riwayat <ChevronRight :size="15" :stroke-width="2" aria-hidden="true" />
          </NuxtLink>
        </div>
        <UiRoundedBarChart
          :items="chartItems"
          unit="pt"
          variant="area"
          :dark="true"
          empty-text="Grafik muncul setelah kegiatan pertama ditutup panitia."
        />
      </section>

      <!-- Agenda berikutnya -->
      <section v-if="data?.upcoming?.length" class="mb-2">
        <h2 class="mb-2 text-body font-semibold text-text-primary">Agenda Berikutnya</h2>
        <div class="space-y-2.5">
          <NuxtLink
            v-for="u in data.upcoming"
            :key="u.id"
            to="/izin"
            class="ds-card ds-tap flex items-center gap-3 px-4 py-3.5"
            style="border-radius:22px"
          >
            <!-- Tanggal dengan garis pemisah tipis -->
            <div class="flex w-10 shrink-0 flex-col items-center justify-center border-r border-hairline pr-3 text-center leading-none" aria-hidden="true">
              <span class="text-h2 font-bold text-ink tabular-nums">{{ u.dateLabel.split(' ')[0] }}</span>
              <span class="mt-0.5 text-[10px] font-semibold uppercase text-text-muted">{{ u.dateLabel.split(' ')[1] }}</span>
            </div>

            <div class="min-w-0 flex-1">
              <p class="text-body font-semibold text-text-primary leading-snug">{{ u.title }}</p>
              <p class="mt-0.5 text-caption text-text-muted truncate">
                {{ u.categoryLabel }} · {{ u.startTime }} WITA
              </p>
            </div>

            <span class="inline-flex shrink-0 items-center gap-0.5 text-caption font-semibold text-ink">
              Izin <ChevronRight :size="15" :stroke-width="2" class="text-text-muted" aria-hidden="true" />
            </span>
          </NuxtLink>
        </div>
      </section>
    </template>
  </UiScreen>
</template>
