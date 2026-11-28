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
    bg: '#ECFDF5',
    badgeBg: '#D1FAE5',
    badgeColor: '#047857',
    icon: QrCode,
    iconBg: '#10B981',
    iconColor: '#FFFFFF',
  },
  {
    badge: 'Keaktifan Real-Time',
    title: 'Pantau Poin &\nTingkat Hadir',
    desc: 'Akumulasi poin, kuota izin, dan status SP-1 terpantau transparan.',
    bg: '#FFFBEB',
    badgeBg: '#FEF3C7',
    badgeColor: '#B45309',
    icon: KeyRound,
    iconBg: '#F59E0B',
    iconColor: '#FFFFFF',
  },
  {
    badge: 'Izin Digital',
    title: 'Ajukan Izin\nLangsung dari HP',
    desc: 'Kirim pengajuan izin dan pantau verifikasi BPH secara langsung.',
    bg: '#EAF0EC',
    badgeBg: '#FFFFFF',
    badgeColor: '#18181B',
    icon: FileText,
    iconBg: '#18181B',
    iconColor: '#FFFFFF',
  },
] as const

const QUICK_TILES = [
  { label: 'Scan QR', next: '/scan', icon: QrCode, bg: '#ECFDF5', color: '#047857' },
  { label: 'Pakai PIN', next: '/', icon: KeyRound, bg: '#FEF3C7', color: '#B45309' },
  { label: 'Ajukan Izin', next: '/izin', icon: FileText, bg: '#EAF0EC', color: '#18181B' },
  { label: 'Riwayat', next: '/riwayat', icon: History, bg: '#EAF0EC', color: '#18181B' },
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
      }, 900)
    }
  }

  slideTimer = setInterval(() => {
    if (step.value === 'welcome') {
      activeSlide.value = (activeSlide.value + 1) % SLIDES.length
    }
  }, 4500)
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
    <!-- TAHAP 0: SPLASH SCREEN MINIMALIS -->
    <div
      v-if="step === 'splash'"
      class="relative flex min-h-full flex-1 cursor-pointer flex-col items-center justify-between overflow-hidden bg-[#047857] px-6 pb-9 pt-safe text-white"
      @click="skipSplash"
    >
      <!-- Satu lengkungan arsitektural bersih di sudut kanan atas -->
      <div
        aria-hidden="true"
        class="pointer-events-none -right-20 -top-20 absolute h-56 w-56 rounded-full bg-[#FBBF24]/90"
      />
      <!-- Satu bidang lengkung bawah yang tidak bertabrakan dengan teks -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 bottom-0 h-28 rounded-t-[44px] bg-[#065F46]/55"
      />

      <div />

      <div class="ds-rise relative z-10 flex flex-col items-center text-center">
        <img
          src="/icon.svg?v=2"
          alt="Logo Absen PSKSE"
          width="76"
          height="76"
          class="h-[76px] w-[76px] rounded-[22px]"
        >
        <p class="mt-4 text-[30px] font-extrabold tracking-tight leading-none text-white">
          absen<span class="text-[#FDE68A]">.</span>kse
        </p>
        <p class="mt-1.5 text-caption font-medium text-white/80">
          PSKSE UNSRAT Manado
        </p>
      </div>

      <p class="relative z-10 max-w-[260px] text-center text-[11px] leading-relaxed text-white/85">
        Portal Presensi &amp; Keaktifan Beswan<br>
        Paguyuban Sabua Karya Salemba Empat
      </p>
    </div>

    <!-- TAHAP 1: PRE-LOGIN WELCOME HUB (MINIMALIS) -->
    <div
      v-else-if="step === 'welcome'"
      class="flex min-h-full flex-1 flex-col justify-between bg-surface"
    >
      <!-- Banner Info Atas (flat editorial, menyatu sampai status bar) -->
      <div>
        <div
          class="rounded-b-[28px] px-5 pb-6 pt-safe transition-colors duration-200"
          :style="{ backgroundColor: SLIDES[activeSlide].bg }"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <div class="flex items-start justify-between gap-4 pt-5">
            <div class="min-w-0 flex-1">
              <span
                class="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold"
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
              <p class="mt-1.5 text-caption leading-relaxed text-text-muted">
                {{ SLIDES[activeSlide].desc }}
              </p>
            </div>

            <span
              class="mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
              :style="{
                backgroundColor: SLIDES[activeSlide].iconBg,
                color: SLIDES[activeSlide].iconColor,
              }"
              aria-hidden="true"
            >
              <component :is="SLIDES[activeSlide].icon" :size="22" :stroke-width="2" />
            </span>
          </div>
        </div>

        <!-- Indikator slide + tombol bantuan sejajar -->
        <div class="mt-3.5 flex items-center justify-between px-5">
          <div class="w-10" aria-hidden="true" />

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
            class="ds-tap flex h-10 w-10 items-center justify-center rounded-full bg-canvas text-text-primary"
            aria-label="Bantuan masuk"
            @click="showHelp = true"
          >
            <HelpCircle :size="18" :stroke-width="2" />
          </button>
        </div>
      </div>

      <!-- Lockup Merek Bersih di Tengah -->
      <div class="ds-rise flex flex-col items-center px-6 py-4 text-center">
        <div class="flex items-center gap-3">
          <img
            src="/icon.svg?v=2"
            alt="Absen PSKSE"
            width="42"
            height="42"
            class="h-[42px] w-[42px] rounded-[13px]"
          >
          <div class="text-left">
            <p class="text-[26px] font-extrabold tracking-tight leading-none text-text-primary">
              absen<span class="text-emerald">.</span>kse
            </p>
            <p class="mt-1 text-[11px] font-semibold text-text-muted">
              PSKSE UNSRAT Manado
            </p>
          </div>
        </div>
      </div>

      <!-- Pintasan Fitur & Tombol Masuk -->
      <div class="px-5 pb-8">
        <div class="grid grid-cols-4 gap-2.5">
          <button
            v-for="tile in QUICK_TILES"
            :key="tile.label"
            type="button"
            class="ds-tap flex flex-col items-center gap-1.5"
            @click="openLoginForm(tile.next)"
          >
            <span
              class="flex h-[54px] w-[54px] items-center justify-center rounded-[18px]"
              :style="{ backgroundColor: tile.bg, color: tile.color }"
            >
              <component :is="tile.icon" :size="22" :stroke-width="1.9" />
            </span>
            <span class="text-[11.5px] font-semibold leading-tight text-text-primary">
              {{ tile.label }}
            </span>
          </button>
        </div>

        <button
          type="button"
          class="ds-btn-primary ds-tap mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-emerald-deep text-white"
          @click="openLoginForm('/')"
        >
          <LogIn :size="18" :stroke-width="2.1" />
          <span>Masuk Akun Beswan</span>
        </button>

        <p class="mt-3 text-center text-[11px] font-medium text-text-muted">
          Periode 2026–2027 · UNSRAT Manado
        </p>
      </div>
    </div>

    <!-- TAHAP 2: HALAMAN LOGIN -->
    <div v-else class="flex min-h-full flex-1 flex-col bg-canvas px-4 pb-7 pt-safe">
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
          <HelpCircle :size="18" :stroke-width="2" />
        </button>
      </div>

      <div class="flex flex-1 flex-col justify-center py-4">
        <div class="ds-rise flex flex-col items-center text-center">
          <img
            src="/icon.svg?v=2"
            alt="Absen PSKSE"
            width="60"
            height="60"
            class="h-[60px] w-[60px] rounded-[18px]"
          >
          <h1 class="mt-3.5 text-[22px] font-extrabold leading-tight text-text-primary">
            Presensi &amp; Keaktifan
          </h1>
          <p class="mt-1 text-caption text-text-muted">
            Masuk dengan Nomor Registrasi KSE kamu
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
