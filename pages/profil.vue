<script setup lang="ts">
import {
  IdCard, GraduationCap, Phone, ShieldCheck, LogOut, Download, Share2,
  Trophy, PieChart, FileText, ShieldAlert, Info, Code2,
} from 'lucide-vue-next'
import { fmtPoints, STATUS_STYLE, type ActivityStatus } from '~/utils/format'

useHead({ title: 'Profil · Portal Presensi PSKSE UNSRAT' })

const { user, logout } = useAuth()
const { data, refresh } = await useFetch('/api/beswan/summary', {
  lazy: true,
  getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
})
const recap = computed(() => data.value?.recap)
const statusText = computed(() => {
  if (!recap.value) return ''
  const st = recap.value.status as ActivityStatus
  const raw = STATUS_STYLE[st].label.toLowerCase()
  return `${raw.charAt(0).toUpperCase() + raw.slice(1)} · ${fmtPoints(recap.value.attendancePercent)}%`
})

/* Petunjuk pemasangan PWA (Add to Home Screen) */
const installPrompt = ref<{ prompt: () => Promise<void> } | null>(null)
const isIos = ref(false)
const installed = ref(false)

onMounted(() => {
  if (data.value) refresh()
  isIos.value = /iphone|ipad|ipod/i.test(navigator.userAgent)
  installed.value = window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: fullscreen)').matches
  window.addEventListener('beforeinstallprompt', onPrompt)
})
onUnmounted(() => window.removeEventListener('beforeinstallprompt', onPrompt))

function onPrompt(e: Event) {
  e.preventDefault()
  installPrompt.value = e as unknown as { prompt: () => Promise<void> }
}

const GROUP = { REGULER: 'Beswan Reguler', KOAS_PROFESI: 'Beswan Koas & Profesi' }
const MEMBER = { PENGURUS: 'Pengurus', MAGANG: 'Magang' }
const isCreator = computed(() => user.value?.noReg === '10328281')
</script>

<template>
  <UiScreen>
    <UiScreenHeader title="Profil Beswan" subtitle="Identitas & rekap keaktifan pribadi" back="/" />

    <!-- Kartu identitas gelap matte (skala kompak mobile) -->
    <section class="ds-rise overflow-hidden bg-ink p-4 text-white" style="border-radius:24px">
      <div class="flex items-center gap-3.5">
        <div
          class="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-[#A3F752] text-[19px] font-extrabold text-[#111111]"
          aria-hidden="true"
        >
          {{ ((user?.fullName ?? 'B').trim()[0] || 'B').toUpperCase() }}
        </div>

        <div class="min-w-0 flex-1">
          <h2 class="text-[18px] font-bold leading-snug text-white truncate">{{ user?.fullName }}</h2>
          <p class="mt-0.5 text-caption text-white/70 truncate">
            {{ GROUP[user?.studyGroup ?? 'REGULER'] }} · {{ MEMBER[user?.memberStatus ?? 'PENGURUS'] }}
          </p>
          <p v-if="recap" class="mt-1 text-caption font-semibold text-[#A3F752]">
            Status Keaktifan: {{ statusText }}
          </p>
        </div>
      </div>

      <div
        v-if="isCreator"
        class="mt-3.5 flex items-center justify-between gap-2 border-t border-white/10 pt-3"
      >
        <span class="inline-flex items-center gap-1.5 rounded-full bg-[#A3F752] px-2.5 py-1 text-[12px] font-bold tracking-tight text-[#111111]">
          <Code2 :size="13" :stroke-width="2.4" aria-hidden="true" />
          Software Developer
        </span>
        <span class="text-[11px] font-medium text-white/60 truncate">
          Pengembang Aplikasi
        </span>
      </div>
    </section>

    <!-- Detail (ikon langsung tanpa lingkaran abu-abu di dalam kartu) -->
    <section class="ds-card mt-4 divide-y divide-hairline">
      <div class="flex items-center gap-3.5 px-4 py-3.5">
        <IdCard :size="18" :stroke-width="1.8" class="shrink-0 text-text-muted" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <p class="text-caption text-text-muted">Nomor Registrasi KSE</p>
          <p class="text-body font-semibold text-text-primary truncate">{{ user?.noReg }}</p>
        </div>
      </div>

      <div v-if="user?.faculty" class="flex items-center gap-3.5 px-4 py-3.5">
        <GraduationCap :size="18" :stroke-width="1.8" class="shrink-0 text-text-muted" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <p class="text-caption text-text-muted">Fakultas / Program Studi</p>
          <p class="text-body font-semibold text-text-primary truncate">{{ user.faculty }}</p>
        </div>
      </div>

      <div v-if="user?.phone" class="flex items-center gap-3.5 px-4 py-3.5">
        <Phone :size="18" :stroke-width="1.8" class="shrink-0 text-text-muted" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <p class="text-caption text-text-muted">Kontak</p>
          <p class="text-body font-semibold text-text-primary truncate">{{ user.phone }}</p>
        </div>
      </div>

      <div v-if="user?.position" class="flex items-center gap-3.5 px-4 py-3.5">
        <ShieldCheck :size="18" :stroke-width="1.8" class="shrink-0 text-emerald-deep" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <p class="text-caption text-text-muted">Jabatan / Divisi</p>
          <p class="text-body font-semibold text-text-primary truncate">
            {{ user.position }}
          </p>
        </div>
      </div>
    </section>

    <!-- Rekap berpasangan (pola Ref2) -->
    <section v-if="recap" class="mt-4 space-y-3">
      <div class="ds-stat-pair">
        <div class="p-4">
          <p class="flex items-center gap-1.5 text-caption font-medium text-text-muted">
            <Trophy :size="14" :stroke-width="2" class="text-emerald-deep" aria-hidden="true" />
            Total Poin
          </p>
          <p class="ds-figure mt-1.5">
            <span class="ds-value text-h1">{{ fmtPoints(recap.totalPoints) }}</span>
            <span class="ds-unit">poin</span>
          </p>
        </div>

        <span class="ds-divider" aria-hidden="true" />

        <div class="p-4">
          <p class="flex items-center gap-1.5 text-caption font-medium text-text-muted">
            <PieChart :size="14" :stroke-width="2" class="text-emerald-deep" aria-hidden="true" />
            Kehadiran
          </p>
          <p class="ds-figure mt-1.5">
            <span class="ds-value text-h1">{{ fmtPoints(recap.attendancePercent) }}</span>
            <span class="ds-unit-tight">%</span>
          </p>
        </div>
      </div>

      <div class="ds-stat-pair">
        <div class="p-4">
          <p class="flex items-center gap-1.5 text-caption font-medium text-text-muted">
            <FileText :size="14" :stroke-width="2" aria-hidden="true" />
            Izin Terpakai
          </p>
          <p class="ds-figure mt-1.5">
            <span class="ds-value text-h1">{{ recap.leaveUsed }}</span>
            <span class="ds-unit">/ {{ recap.leaveQuota ?? 'bebas' }}</span>
          </p>
        </div>

        <span class="ds-divider" aria-hidden="true" />

        <div class="p-4">
          <p class="flex items-center gap-1.5 text-caption font-medium text-text-muted">
            <ShieldAlert :size="14" :stroke-width="2" :class="recap.alfa > 0 ? 'text-coral-ink' : ''" aria-hidden="true" />
            Alfa
          </p>
          <p class="ds-figure mt-1.5">
            <span class="ds-value text-h1">{{ recap.alfa }}</span>
            <span class="ds-unit">kali</span>
          </p>
          <p v-if="recap.spLabel" class="mt-1 text-caption font-semibold text-coral-ink">{{ recap.spLabel }}</p>
          <!--
            Bila cacah alfa yang tampil berbeda dari dasar SP, selisihnya harus
            dijelaskan - kalau tidak, beswan melihat "2 kali" bersanding dengan
            SP-1 yang ambangnya 3 kali dan menyangka sistemnya salah hitung.
          -->
          <p v-if="recap.alfaSp !== recap.alfa" class="mt-1 text-caption text-text-muted">
            Dasar SP: {{ recap.alfaSp }}× alfa kegiatan resmi sejak awal kepengurusan
          </p>
        </div>
      </div>
    </section>

    <!-- Pasang ke layar utama -->
    <section v-if="!installed" class="ds-card mt-4 p-4">
      <div class="flex items-start gap-3">
        <Download :size="18" :stroke-width="1.8" class="mt-0.5 shrink-0 text-emerald-deep" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <h3 class="text-body font-semibold text-text-primary">Pasang ke Layar Utama</h3>
          <p class="mt-0.5 text-caption text-text-muted">
            <template v-if="isIos">
              Buka menu <Share2 :size="13" class="inline" :stroke-width="2.2" /> Bagikan di Safari,
              lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
            </template>
            <template v-else>
              Pilih <strong>Instal Aplikasi</strong> di menu browser (bukan Buat Pintasan) agar terbuka layar penuh tanpa bar alamat.
            </template>
          </p>
          <button
            v-if="installPrompt"
            type="button"
            class="ds-btn-primary ds-tap mt-3 w-full"
            @click="installPrompt.prompt()"
          >
            <Download :size="18" :stroke-width="2.2" /> Pasang Aplikasi
          </button>
        </div>
      </div>
    </section>

    <!-- Info aturan -->
    <section class="ds-card mt-4 p-4">
      <div class="flex items-start gap-3">
        <Info :size="18" :stroke-width="1.8" class="mt-0.5 shrink-0 text-text-muted" aria-hidden="true" />
        <div class="text-caption text-text-muted">
          <h3 class="text-body font-semibold text-text-primary">Ketentuan Poin Singkat</h3>
          <ul class="mt-1.5 space-y-1">
            <li>Hadir ≤ 30 menit setelah mulai: poin penuh.</li>
            <li>Menit ke-31 s.d. 60: 50% poin.</li>
            <li>Lebih dari 1 jam: 1 poin mutlak.</li>
            <li>Pulang sebelum tuntas: poin dipotong 50%.</li>
            <li>3× Alfa → SP-1 · 6× → SP-2 · 9× → SP-3.</li>
          </ul>
        </div>
      </div>
    </section>

    <button type="button" class="ds-btn-ghost ds-tap mt-4 w-full text-[#C2410C]" @click="logout">
      <LogOut :size="18" :stroke-width="2.2" /> Keluar Akun
    </button>

    <p class="mt-4 text-center text-caption text-text-muted">
      Paguyuban Sabua Karya Salemba Empat<br>Universitas Sam Ratulangi Manado · 2025–2026
    </p>

  </UiScreen>
</template>
