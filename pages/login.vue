<script setup lang="ts">
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  History,
  IdCard,
  KeyRound,
  LockKeyhole,
  LogIn,
  QrCode,
} from 'lucide-vue-next'
import { errMessage } from '~/utils/format'

useHead({ title: 'Masuk · Portal Presensi PSKSE UNSRAT' })

const { login } = useAuth()
const toast = useToast()
const route = useRoute()

type Step = 'splash' | 'welcome' | 'form'

const hasNextParam = computed(() => Boolean(route.query.next))
const step = ref<Step>(hasNextParam.value ? 'form' : 'splash')
const activeSlide = ref(0)
const showHelp = ref(false)
const pendingNext = ref<string>(String(route.query.next ?? '/'))

const noReg = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)

const SLIDES = [
  {
    badge: 'Periode 2026–2027',
    title: 'Presensi Cepat,\nTanpa Ribet',
    desc: 'Scan QR atau masukkan PIN 6 digit saat kegiatan berlangsung.',
    bg: 'linear-gradient(135deg, #D9F99D 0%, #A7F3D0 52%, #10B981 100%)',
    badgeBg: 'rgba(4, 120, 87, 0.14)',
    badgeColor: '#065F46',
    accentColor: '#059669',
  },
  {
    badge: 'Keaktifan Real-Time',
    title: 'Pantau Poin &\nTingkat Hadir',
    desc: 'Akumulasi poin, kuota izin, dan status SP-1 terpantau transparan.',
    bg: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 55%, #F59E0B 100%)',
    badgeBg: 'rgba(180, 83, 9, 0.14)',
    badgeColor: '#92400E',
    accentColor: '#D97706',
  },
  {
    badge: 'Izin Digital',
    title: 'Ajukan Izin\nLangsung dari HP',
    desc: 'Kirim pengajuan izin dan pantau verifikasi BPH secara langsung.',
    bg: 'linear-gradient(135deg, #D1FAE5 0%, #6EE7B7 55%, #047857 100%)',
    badgeBg: 'rgba(4, 120, 87, 0.14)',
    badgeColor: '#064E3B',
    accentColor: '#047857',
  },
] as const

const QUICK_TILES = [
  { label: 'Scan QR', next: '/scan', icon: QrCode, bg: '#A7F3D0', color: '#065F46' },
  { label: 'Pakai PIN', next: '/', icon: KeyRound, bg: '#FDE68A', color: '#92400E' },
  { label: 'Ajukan Izin', next: '/izin', icon: FileText, bg: '#D1FAE5', color: '#047857' },
  { label: 'Riwayat', next: '/riwayat', icon: History, bg: '#E2E8F0', color: '#18181B' },
] as const

const pendingNextLabel = computed(() => {
  const match = QUICK_TILES.find(t => t.next === pendingNext.value)
  return match && pendingNext.value !== '/' ? match.label : ''
})

let splashTimer: ReturnType<typeof setTimeout> | null = null
let slideTimer: ReturnType<typeof setInterval> | null = null
let touchStartX = 0

onMounted(() => {
  if (step.value === 'splash') {
    const seen = sessionStorage.getItem('pskse:splash-seen') === '1'
    if (seen) {
      step.value = 'welcome'
    } else {
      sessionStorage.setItem('pskse:splash-seen', '1')
      splashTimer = setTimeout(() => {
        if (step.value === 'splash') step.value = 'welcome'
      }, 950)
    }
  }

  slideTimer = setInterval(() => {
    if (step.value === 'welcome') {
      activeSlide.value = (activeSlide.value + 1) % SLIDES.length
    }
  }, 4200)
})

onUnmounted(() => {
  if (splashTimer) clearTimeout(splashTimer)
  if (slideTimer) clearInterval(slideTimer)
})

function skipSplash() {
  if (splashTimer) clearTimeout(splashTimer)
  step.value = 'welcome'
}

function openLoginForm(nextPath = '/') {
  pendingNext.value = nextPath
  step.value = 'form'
}

function onTouchStart(e: TouchEvent) {
  touchStartX = e.touches[0]?.clientX ?? 0
}

function onTouchEnd(e: TouchEvent) {
  const endX = e.changedTouches[0]?.clientX ?? 0
  const dx = endX - touchStartX
  if (Math.abs(dx) < 36) return
  if (dx < 0) activeSlide.value = (activeSlide.value + 1) % SLIDES.length
  else activeSlide.value = (activeSlide.value - 1 + SLIDES.length) % SLIDES.length
}

async function submit() {
  if (loading.value) return
  loading.value = true
  try {
    await login(noReg.value.trim(), password.value)
    await navigateTo(pendingNext.value || '/')
  } catch (e) {
    toast.error(errMessage(e, 'Gagal masuk. Periksa kembali data kamu.'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <UiScreen :with-nav="false" :flush="true" class="!pb-0">
    <!-- TAHAP 0: SPLASH SCREEN BERWARNA ALA APLIKASI MOBILE MODERN -->
    <div
      v-if="step === 'splash'"
      class="relative flex min-h-full flex-1 cursor-pointer flex-col items-center justify-between overflow-hidden bg-[#059669] px-6 pb-8 pt-safe text-white"
      @click="skipSplash"
    >
      <!-- Bentuk organik dekoratif -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#FBBF24]/90"
      />
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -left-20 top-12 h-44 w-44 rounded-full bg-[#A7F3D0]/30"
      />
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[#34D399]/80"
      />
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -bottom-12 -right-10 h-44 w-44 rounded-full bg-[#FDE68A]/85"
      />

      <div />

      <div class="ds-rise relative z-10 flex flex-col items-center text-center">
        <img
          src="/icon.svg?v=2"
          alt="Logo Absen PSKSE"
          width="84"
          height="84"
          class="h-[84px] w-[84px] rounded-[24px] shadow-[0_18px_40px_-10px_rgba(0,0,0,0.28)]"
        >
        <div class="mt-4 flex flex-col items-center">
          <span class="text-[32px] font-extrabold tracking-tight leading-none text-white">
            absen<span class="text-[#FDE68A]">.</span>kse
          </span>
          <div class="mt-1.5 flex items-center gap-2">
            <span class="h-1.5 w-8 rounded-full bg-[#A7F3D0]" />
            <span class="text-caption font-semibold text-white/90">by PSKSE UNSRAT</span>
          </div>
        </div>
      </div>

      <p class="relative z-10 max-w-[280px] text-center text-[11px] leading-relaxed text-white/85">
        Portal Presensi &amp; Monitoring Keaktifan Resmi<br>
        Paguyuban Sabua Karya Salemba Empat UNSRAT Manado.
      </p>
    </div>

    <!-- TAHAP 1: PRE-LOGIN WELCOME HUB -->
    <div
      v-else-if="step === 'welcome'"
      class="relative flex min-h-full flex-1 flex-col justify-between overflow-hidden bg-surface"
    >
      <!-- Aksen sudut bawah lembut -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -bottom-16 -left-12 h-36 w-36 rounded-full bg-[#D9F99D]/80"
      />
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -bottom-14 -right-10 h-32 w-32 rounded-full bg-[#A7F3D0]/75"
      />

      <!-- Banner Carousel Atas (menyatu sampai status bar) -->
      <div>
        <div
          class="relative overflow-hidden rounded-b-[34px] px-5 pb-6 pt-safe transition-all duration-300"
          :style="{ background: SLIDES[activeSlide].bg }"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <!-- Lingkaran dekorasi kanan atas -->
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full opacity-25"
            :style="{ backgroundColor: SLIDES[activeSlide].accentColor }"
          />

          <div class="relative z-10 flex items-center justify-between gap-3 pt-4">
            <div class="max-w-[235px]">
              <span
                class="inline-block rounded-full px-3 py-1 text-[11px] font-bold"
                :style="{
                  backgroundColor: SLIDES[activeSlide].badgeBg,
                  color: SLIDES[activeSlide].badgeColor,
                }"
              >
                {{ SLIDES[activeSlide].badge }}
              </span>
              <h2 class="mt-2.5 whitespace-pre-line text-[21px] font-extrabold leading-tight text-text-primary">
                {{ SLIDES[activeSlide].title }}
              </h2>
              <p class="mt-1.5 text-caption leading-snug text-text-primary/75">
                {{ SLIDES[activeSlide].desc }}
              </p>
            </div>

            <img
              src="/icon.svg?v=2"
              alt=""
              width="78"
              height="78"
              class="h-[78px] w-[78px] shrink-0 rounded-[22px] shadow-[0_12px_28px_-8px_rgba(17,24,39,0.22)]"
            >
          </div>
        </div>

        <!-- Indikator slide + tombol bantuan -->
        <div class="relative mt-3.5 flex items-center justify-center px-5">
          <div class="flex items-center gap-1.5">
            <button
              v-for="(s, idx) in SLIDES"
              :key="s.badge"
              type="button"
              :aria-label="`Slide ${idx + 1}`"
              class="h-1.5 rounded-full transition-all duration-200"
              :class="activeSlide === idx ? 'w-5 bg-ink' : 'w-1.5 bg-hairline'"
              @click="activeSlide = idx"
            />
          </div>

          <button
            type="button"
            class="ds-tap absolute right-5 flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-text-primary"
            aria-label="Bantuan masuk"
            @click="showHelp = true"
          >
            <HelpCircle :size="19" :stroke-width="2" />
          </button>
        </div>
      </div>

      <!-- Lockup Merek di Tengah -->
      <div class="ds-rise relative z-10 flex flex-col items-center px-6 py-4 text-center">
        <div class="flex items-center gap-2.5">
          <img
            src="/icon.svg?v=2"
            alt="Absen PSKSE"
            width="44"
            height="44"
            class="h-11 w-11 rounded-[14px]"
          >
          <div class="text-left">
            <p class="text-[26px] font-extrabold tracking-tight leading-none text-text-primary">
              absen<span class="text-emerald">.</span>kse
            </p>
            <div class="mt-1 flex items-center gap-1.5">
              <span class="h-1 w-6 rounded-full bg-emerald" />
              <span class="text-[11px] font-semibold text-text-muted">PSKSE UNSRAT</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 4 Pintasan Fitur & Tombol Masuk -->
      <div class="relative z-10 px-5 pb-7">
        <div class="grid grid-cols-4 gap-2.5">
          <button
            v-for="tile in QUICK_TILES"
            :key="tile.label"
            type="button"
            class="ds-tap flex flex-col items-center gap-1.5"
            @click="openLoginForm(tile.next)"
          >
            <span
              class="flex h-14 w-14 items-center justify-center rounded-[18px]"
              :style="{ backgroundColor: tile.bg, color: tile.color }"
            >
              <component :is="tile.icon" :size="24" :stroke-width="2" />
            </span>
            <span class="text-[11.5px] font-semibold leading-tight text-text-primary">
              {{ tile.label }}
            </span>
          </button>
        </div>

        <button
          type="button"
          class="ds-btn-primary ds-tap mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-emerald-deep text-white shadow-[0_10px_24px_-8px_rgba(4,120,87,0.45)]"
          @click="openLoginForm('/')"
        >
          <LogIn :size="18" :stroke-width="2.2" />
          <span>Masuk Akun Beswan</span>
        </button>

        <p class="mt-3 text-center text-[11px] font-medium text-text-muted">
          Periode 2026–2027 · UNSRAT Manado
        </p>
      </div>
    </div>

    <!-- TAHAP 2: HALAMAN LOGIN BERSIH & MODERN -->
    <div v-else class="flex min-h-full flex-1 flex-col bg-canvas px-4 pb-6 pt-safe">
      <div class="flex items-center justify-between pt-3">
        <button
          type="button"
          class="ds-tap ds-icon-btn bg-surface text-text-primary"
          aria-label="Kembali ke beranda masuk"
          @click="step = 'welcome'"
        >
          <ArrowLeft :size="19" :stroke-width="2.1" />
        </button>
        <span class="text-caption font-semibold text-text-muted">Masuk Akun</span>
        <button
          type="button"
          class="ds-tap ds-icon-btn bg-surface text-text-primary"
          aria-label="Bantuan masuk"
          @click="showHelp = true"
        >
          <HelpCircle :size="19" :stroke-width="2" />
        </button>
      </div>

      <div class="flex flex-1 flex-col justify-center py-4">
        <div class="ds-rise flex flex-col items-center text-center">
          <img
            src="/icon.svg?v=2"
            alt="Absen PSKSE"
            width="68"
            height="68"
            class="h-[68px] w-[68px] rounded-[20px] shadow-[0_12px_28px_-10px_rgba(4,120,87,0.35)]"
          >
          <h1 class="mt-4 text-[22px] font-extrabold leading-tight text-text-primary">
            Presensi &amp; Keaktifan Beswan
          </h1>
          <p class="mt-1 text-caption text-text-muted">
            Paguyuban Sabua Karya Salemba Empat · UNSRAT Manado
          </p>

          <span
            v-if="pendingNextLabel"
            class="mt-2.5 inline-flex items-center rounded-full bg-tint px-3 py-1 text-[11px] font-semibold text-emerald-deep"
          >
            Setelah masuk: {{ pendingNextLabel }}
          </span>
        </div>

        <form class="ds-rise mt-6 space-y-3.5" style="animation-delay:60ms" @submit.prevent="submit">
          <div>
            <label for="noreg" class="mb-1.5 block text-caption font-semibold text-text-primary">
              Nomor Registrasi KSE
            </label>
            <div class="relative">
              <IdCard
                :size="18" :stroke-width="2"
                class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                id="noreg"
                v-model="noReg"
                type="text"
                inputmode="text"
                autocomplete="username"
                required
                placeholder="Contoh: KSE-2025-001"
                class="ds-input pl-11"
              >
            </div>
          </div>

          <div>
            <label for="pw" class="mb-1.5 block text-caption font-semibold text-text-primary">
              Kata Sandi
            </label>
            <div class="relative">
              <LockKeyhole
                :size="18" :stroke-width="2"
                class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                id="pw"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                required
                placeholder="Masukkan kata sandi"
                class="ds-input pl-11 pr-12"
              >
              <button
                type="button"
                class="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted"
                :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
                @click="showPassword = !showPassword"
              >
                <component :is="showPassword ? EyeOff : Eye" :size="18" :stroke-width="2" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            class="ds-btn-primary ds-tap mt-2 w-full rounded-full bg-emerald-deep text-white"
            :disabled="loading"
          >
            <template v-if="loading">Memproses…</template>
            <template v-else>Masuk</template>
          </button>
        </form>

        <p class="mt-5 text-center text-caption text-text-muted">
          Akun terikat pada daftar resmi beswan aktif.<br>
          Lupa kata sandi? Hubungi Sekretaris BPH.
        </p>
      </div>
    </div>

    <!-- Bottom Sheet Bantuan Login -->
    <UiBottomSheet :open="showHelp" title="Bantuan Masuk" @close="showHelp = false">
      <div class="space-y-3 text-body text-text-primary">
        <div class="rounded-2xl bg-canvas p-3.5">
          <p class="font-semibold">Format Nomor Registrasi</p>
          <p class="mt-0.5 text-caption text-text-muted">
            Gunakan nomor registrasi resmi KSE kamu (contoh: <span class="font-semibold text-text-primary">KSE-2025-001</span>).
          </p>
        </div>
        <div class="rounded-2xl bg-canvas p-3.5">
          <p class="font-semibold">Lupa Kata Sandi?</p>
          <p class="mt-0.5 text-caption text-text-muted">
            Hubungi Sekretaris BPH PSKSE UNSRAT untuk reset kata sandi akun beswan kamu.
          </p>
        </div>
      </div>
    </UiBottomSheet>
  </UiScreen>
</template>
