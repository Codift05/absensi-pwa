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

// Sembunyikan kartu "sudah presensi" dari Beranda saja (pakai cookie agar SSR tidak berkedip)
const DISMISS_KEY = 'pskse:dismissed-done'
const dismissedIds = useCookie<string[]>('pskse_dismissed_done', {
  default: () => [],
  maxAge: 60 * 60 * 24 * 180,
})
const visibleDone = computed(() =>
  (data.value?.activeEvents?.filter(e => e.myStatus === 'HADIR') ?? [])
    .filter(e => !dismissedIds.value.includes(e.id)),
)

function dismissDone(id: string) {
  if (!dismissedIds.value.includes(id)) {
    dismissedIds.value = [...dismissedIds.value, id]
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
  /* Angka yang mendasari SP adalah alfa kegiatan resmi sejak awal
     kepengurusan (alfaSp), bukan cacah alfa yang tampil di kartu ini. */
  if (r.spLevel === 0) return `${r.alfaSp}/3 SP-1`
  return r.spLabel
})

const statusLabel = computed(() => {
  const st = (recap.value?.status ?? 'HIJAU') as ActivityStatus
  return st === 'HIJAU' ? 'Hijau · Aman' : st === 'KUNING' ? 'Kuning · Perhatian' : 'Merah · Kritis'
})

onMounted(() => {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (raw) {
      const legacy: string[] = JSON.parse(raw)
      if (legacy.length) {
        dismissedIds.value = Array.from(new Set([...dismissedIds.value, ...legacy]))
      }
      localStorage.removeItem(DISMISS_KEY)
    }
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
    <!-- Header polos menyatu mulus sampai ke atas status bar (tanpa gradasi),
         dan tetap menempel saat beranda digulir seperti UiScreenHeader. -->
    <header class="sticky top-0 z-30 -mx-4 -mt-[env(safe-area-inset-top,0px)] bg-canvas px-4 pb-3" style="padding-top: calc(env(safe-area-inset-top, 0px) + 14px)">
      <div class="flex items-center gap-3">
        <NuxtLink
          to="/profil"
          class="ds-tap flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-[#A3F752] text-[14px] font-extrabold text-[#111111]"
          aria-label="Profil Beswan"
        >
          {{ ((user?.fullName ?? 'B').trim()[0] || 'B').toUpperCase() }}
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
      <!-- Kartu Terpadu: Agenda Aktif (#A3F752 + #111111, tanpa gradasi) + Riwayat Hari Ini -->
      <section
        v-if="active.length || visibleDone.length"
        class="ds-rise mb-3 overflow-hidden bg-surface"
        style="border-radius: 24px"
      >
        <div
          v-for="ev in active"
          :key="ev.id"
          class="relative bg-[#A3F752] p-5 text-[#111111]"
        >
          <div class="flex items-center justify-between">
            <QrCode :size="22" :stroke-width="2" class="text-[#111111]" aria-hidden="true" />

            <div class="flex items-center gap-2">
              <NuxtLink
                to="/scan?mode=pin"
                class="ds-tap relative z-10 inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-3.5 text-caption font-bold text-[#111111]"
                aria-label="Gunakan PIN 6 Digit"
              >
                <KeyRound :size="14" :stroke-width="2.2" aria-hidden="true" /> PIN
              </NuxtLink>
              <NuxtLink
                to="/scan"
                class="ds-tap flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-white
                       after:absolute after:inset-0 after:content-['']"
                aria-label="Scan QR Sekarang"
              >
                <ArrowUpRight :size="17" :stroke-width="2.2" aria-hidden="true" />
              </NuxtLink>
            </div>
          </div>

          <p class="mt-4 text-caption font-semibold text-[#111111]/75">
            Presensi dibuka · +{{ ev.basePoints }} poin
          </p>
          <h2 class="mt-1 text-[21px] font-extrabold leading-snug text-[#111111]">
            {{ ev.title }}
          </h2>

          <div class="mt-4 flex items-end justify-between gap-3">
            <p class="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] font-medium text-[#111111]/80">
              <span class="inline-flex items-center gap-1.5">
                <Clock :size="13" :stroke-width="2" aria-hidden="true" /> {{ ev.startTime.slice(0, 5) }} WITA
              </span>
              <span v-if="ev.location" class="inline-flex items-center gap-1.5 truncate">
                <MapPin :size="13" :stroke-width="2" aria-hidden="true" /> {{ ev.location }}
              </span>
            </p>

            <div class="flex shrink-0 items-center gap-1" aria-hidden="true">
              <span class="h-1.5 w-1.5 rounded-full bg-[#111111]/25" />
              <span class="h-2 w-2 rounded-full bg-[#111111]/45" />
              <span class="h-2.5 w-2.5 rounded-full bg-[#111111]/70" />
              <span class="h-3 w-3 rounded-full bg-[#111111]" />
            </div>
          </div>
        </div>

        <!-- Sudah presensi pada agenda terbuka (menyatu di kartu yang sama, bisa ditutup dari Beranda) -->
        <div v-if="visibleDone.length" class="divide-y divide-hairline">
          <div
            v-for="ev in visibleDone"
            :key="`done-${ev.id}`"
            class="flex items-center gap-3 px-4 py-3"
          >
            <CheckCircle2 :size="18" :stroke-width="2" class="shrink-0 text-[#111111]" aria-hidden="true" />
            <div class="min-w-0 flex-1">
              <p class="text-body font-semibold text-[#111111] truncate">{{ ev.title }}</p>
              <p class="text-caption text-text-muted">
                Presensi tercatat {{ ev.myClock }} WITA · {{ fmtPoints(ev.myPoints ?? 0) }} pt
              </p>
            </div>
            <button
              type="button"
              class="ds-tap flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted hover:text-[#111111]"
              aria-label="Sembunyikan dari beranda"
              title="Sembunyikan (tetap tersimpan di Riwayat)"
              @click="dismissDone(ev.id)"
            >
              <X :size="15" :stroke-width="2.2" />
            </button>
          </div>
        </div>
      </section>

      <!-- Hero Status Kehadiran, tampil persis ketika kartu agenda di atas tidak tampil.
           Syaratnya sengaja memakai `active`/`visibleDone` (yang benar-benar dirender),
           bukan `activeEvents` mentah: agenda yang sudah dihadiri lalu disembunyikan
           tetap mengisi `activeEvents`, sehingga dulu Beranda bisa kehilangan kartu
           teratasnya sama sekali, dan hero sempat berkedip lalu hilang saat data segar
           tiba. (#A3F752 + #111111, tanpa gradasi) -->
      <section
        v-if="!active.length && !visibleDone.length && recap"
        class="ds-rise mb-3 overflow-hidden bg-[#A3F752] p-5 text-[#111111]"
        style="border-radius: 24px"
      >
        <div class="flex items-center justify-between">
          <CalendarDays :size="20" :stroke-width="2" class="text-[#111111]" aria-hidden="true" />
          <NuxtLink
            to="/riwayat"
            class="ds-tap flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-white"
            aria-label="Lihat Riwayat Presensi"
          >
            <ArrowUpRight :size="17" :stroke-width="2.2" aria-hidden="true" />
          </NuxtLink>
        </div>
        <p class="mt-4 text-caption font-semibold text-[#111111]/75">Tingkat Kehadiran · {{ statusLabel }}</p>
        <div class="mt-1 flex items-end justify-between gap-3">
          <p class="text-[34px] font-extrabold leading-none tabular-nums text-[#111111]">
            {{ fmtPoints(recap.attendancePercent) }}<span class="text-body font-semibold text-[#111111]/75">%</span>
          </p>
          <div class="flex items-center gap-1 pb-0.5" aria-hidden="true">
            <span class="h-1.5 w-1.5 rounded-full bg-[#111111]/25" />
            <span class="h-2 w-2 rounded-full bg-[#111111]/45" />
            <span class="h-2.5 w-2.5 rounded-full bg-[#111111]/70" />
            <span class="h-3 w-3 rounded-full bg-[#111111]" />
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
              <circle cx="44" cy="4" r="2.5" fill="#A3F752" />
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
              <span class="ds-unit">/{{ recap.leaveQuota ?? 'bebas' }}</span>
            </p>
            <div class="grid grid-cols-4 gap-1 pb-0.5" aria-hidden="true">
              <span
                v-for="i in (recap.leaveQuota ?? 0)"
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
                :class="step <= (recap.alfaSp % 3 || (recap.alfaSp > 0 ? 3 : 0)) ? 'bg-coral-ink' : 'bg-[#CBD5E1]'"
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
            {{ isBph ? 'Dashboard BPH, agenda, verifikasi & laporan' : `${recap?.hadir ?? 0} hadir dari ${recap?.accountableEvents ?? 0} kegiatan` }}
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
          <!-- Tautannya membawa id agenda, sehingga formulir izin langsung
               terbuka dengan kegiatan ini terpilih: beswan tidak perlu
               mencarinya lagi di daftar. -->
          <NuxtLink
            v-for="u in data.upcoming"
            :key="u.id"
            :to="`/izin?event=${u.id}`"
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
