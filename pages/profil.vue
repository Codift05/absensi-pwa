<script setup lang="ts">
import {
  IdCard, GraduationCap, Phone, ShieldCheck, LogOut, Download, Share2,
  Trophy, PieChart, FileText, ShieldAlert, Info,
} from 'lucide-vue-next'
import { fmtPoints, type ActivityStatus } from '~/utils/format'

useHead({ title: 'Profil · Portal Presensi PSKSE UNSRAT' })

const { user, logout } = useAuth()
const { data } = await useFetch('/api/beswan/summary', { lazy: true })
const recap = computed(() => data.value?.recap)

/* Petunjuk pemasangan PWA (Add to Home Screen) */
const installPrompt = ref<{ prompt: () => Promise<void> } | null>(null)
const isIos = ref(false)
const installed = ref(false)

onMounted(() => {
  isIos.value = /iphone|ipad|ipod/i.test(navigator.userAgent)
  installed.value = window.matchMedia('(display-mode: standalone)').matches
  window.addEventListener('beforeinstallprompt', onPrompt)
})
onUnmounted(() => window.removeEventListener('beforeinstallprompt', onPrompt))

function onPrompt(e: Event) {
  e.preventDefault()
  installPrompt.value = e as unknown as { prompt: () => Promise<void> }
}

const GROUP = { REGULER: 'Beswan Reguler', KOAS_PROFESI: 'Beswan Koas & Profesi' }
const MEMBER = { PENGURUS: 'Pengurus', MAGANG: 'Magang' }
</script>

<template>
  <UiScreen>
    <UiScreenHeader title="Profil Beswan" subtitle="Identitas & rekap keaktifan pribadi" back="/" />

    <!-- Kartu identitas -->
    <section class="ds-rise overflow-hidden bg-tint p-5" style="border-radius:28px">
      <div class="flex items-center gap-4">
        <img
          src="/illustrations/avatar-default.webp"
          alt="Avatar profil"
          width="60"
          height="60"
          decoding="async"
          class="h-[60px] w-[60px] shrink-0 rounded-full object-cover"
        >

        <div class="min-w-0 flex-1">
          <h2 class="text-h1 font-bold text-text-primary truncate">{{ user?.fullName }}</h2>
          <p class="text-caption text-emerald-deep truncate">
            {{ GROUP[user?.studyGroup ?? 'REGULER'] }} · {{ MEMBER[user?.memberStatus ?? 'PENGURUS'] }}
          </p>
          <UiStatusBadge
            v-if="recap"
            class="mt-2"
            :status="recap.status as ActivityStatus"
            :percent="recap.attendancePercent"
          />
        </div>
      </div>
    </section>

    <!-- Detail -->
    <section class="ds-card mt-4 divide-y divide-hairline">
      <div class="flex items-center gap-3 p-4">
        <span class="ds-icon-pill bg-canvas text-text-muted" aria-hidden="true"><IdCard :size="18" :stroke-width="2" /></span>
        <div class="min-w-0 flex-1">
          <p class="text-caption text-text-muted">Nomor Registrasi KSE</p>
          <p class="text-h2 font-semibold text-text-primary truncate">{{ user?.noReg }}</p>
        </div>
      </div>

      <div v-if="user?.faculty" class="flex items-center gap-3 p-4">
        <span class="ds-icon-pill bg-canvas text-text-muted" aria-hidden="true"><GraduationCap :size="18" :stroke-width="2" /></span>
        <div class="min-w-0 flex-1">
          <p class="text-caption text-text-muted">Fakultas / Program Studi</p>
          <p class="text-h2 font-semibold text-text-primary truncate">{{ user.faculty }}</p>
        </div>
      </div>

      <div v-if="user?.phone" class="flex items-center gap-3 p-4">
        <span class="ds-icon-pill bg-canvas text-text-muted" aria-hidden="true"><Phone :size="18" :stroke-width="2" /></span>
        <div class="min-w-0 flex-1">
          <p class="text-caption text-text-muted">Kontak</p>
          <p class="text-h2 font-semibold text-text-primary truncate">{{ user.phone }}</p>
        </div>
      </div>

      <div v-if="user?.role === 'BPH'" class="flex items-center gap-3 p-4">
        <span class="ds-icon-pill bg-tint text-emerald-deep" aria-hidden="true"><ShieldCheck :size="18" :stroke-width="2" /></span>
        <div class="min-w-0 flex-1">
          <p class="text-caption text-text-muted">Jabatan Kepengurusan</p>
          <p class="text-h2 font-semibold text-text-primary truncate">
            {{ user.position ?? 'Badan Pengurus Harian' }}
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
            <span class="ds-unit">/ {{ recap.leaveQuota }}</span>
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
        </div>
      </div>
    </section>

    <!-- Pasang ke layar utama -->
    <section v-if="!installed" class="ds-card mt-4 p-4">
      <div class="flex items-start gap-3">
        <span class="ds-icon-pill bg-tint text-emerald-deep" aria-hidden="true"><Download :size="18" :stroke-width="2" /></span>
        <div class="min-w-0 flex-1">
          <h3 class="text-h2 font-semibold text-text-primary">Pasang ke Layar Utama</h3>
          <p class="mt-0.5 text-body text-text-muted">
            <template v-if="isIos">
              Buka menu <Share2 :size="13" class="inline" :stroke-width="2.2" /> Bagikan di Safari,
              lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
            </template>
            <template v-else>
              Pasang aplikasi agar presensi bisa dibuka langsung tanpa membuka browser.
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
        <span class="ds-icon-pill bg-canvas text-text-muted" aria-hidden="true"><Info :size="18" :stroke-width="2" /></span>
        <div class="text-body text-text-muted">
          <h3 class="text-h2 font-semibold text-text-primary">Ketentuan Poin Singkat</h3>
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
