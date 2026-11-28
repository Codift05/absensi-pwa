<script setup lang="ts">
import {
  ArrowLeft,
  ChevronRight,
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
    kicker: 'Presensi Digital · 2026–2027',
    title: 'Presensi Cepat,\nTanpa Ribet',
    desc: 'Scan QR atau masukkan PIN 6 digit langsung saat kegiatan paguyuban berlangsung.',
  },
  {
    kicker: 'Keaktifan Real-Time',
    title: 'Pantau Poin &\nTingkat Hadir',
    desc: 'Akumulasi poin, kuota izin, dan status keaktifan terpantau transparan setiap triwulan.',
  },
  {
    kicker: 'Izin Terintegrasi',
    title: 'Ajukan Izin\nLangsung dari HP',
    desc: 'Kirim alasan atau surat izin secara digital dan pantau verifikasi BPH langsung.',
  },
] as const

const QUICK_ACTIONS = [
  { label: 'Scan QR', hint: 'Kamera presensi', next: '/scan', icon: QrCode },
  { label: 'Pakai PIN', hint: 'Kode 6 digit', next: '/', icon: KeyRound },
  { label: 'Ajukan Izin', hint: 'Kirim keterangan', next: '/izin', icon: FileText },
  { label: 'Riwayat', hint: 'Poin & kehadiran', next: '/riwayat', icon: History },
] as const

const pendingNextLabel = computed(() => {
  const match = QUICK_ACTIONS.find(t => t.next === pendingNext.value)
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
      }, 850)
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
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-[#FBBF24]/90"
      />

      <div />

      <div class="ds-rise relative z-10 flex flex-col items-center text-center">
        <img
          src="/icon.svg?v=2"
          alt="Logo Absen PSKSE"
          width="72"
          height="72"
          class="h-[72px] w-[72px] rounded-[20px]"
        >
        <p class="mt-4 text-[30px] font-extrabold tracking-tight leading-none text-white">
          absen<span class="text-[#FDE68A]">.</span>kse
        </p>
        <p class="mt-1.5 text-caption font-medium text-white/80">
          PSKSE UNSRAT Manado
        </p>
      </div>

      <p class="relative z-10 max-w-[260px] text-center text-[11px] leading-relaxed text-white/80">
        Portal Presensi &amp; Keaktifan Beswan<br>
        Paguyuban Sabua Karya Salemba Empat
      </p>
    </div>

    <!-- TAHAP 1: PRE-LOGIN WELCOME HUB (MINIMALIS, TANPA DOUBLE CARD) -->
    <div
      v-else-if="step === 'welcome'"
      class="flex min-h-full flex-1 flex-col justify-between bg-surface"
    >
      <!-- Header merek menyatu sampai status bar -->
      <header class="flex items-center justify-between border-b border-hairline bg-canvas px-5 pb-3.5 pt-safe">
        <div class="flex items-center gap-2.5 pt-3">
          <img
            src="/icon.svg?v=2"
            alt="Absen PSKSE"
            width="36"
            height="36"
            class="h-9 w-9 rounded-[11px]"
          >
          <div>
            <p class="text-[18px] font-extrabold tracking-tight leading-none text-text-primary">
              absen<span class="text-emerald">.</span>kse
            </p>
            <p class="mt-0.5 text-[11px] font-medium text-text-muted">
              PSKSE UNSRAT · 2026–2027
            </p>
          </div>
        </div>

        <button
          type="button"
          class="ds-tap mt-3 flex h-10 w-10 items-center justify-center rounded-full bg-surface text-text-primary"
          aria-label="Bantuan masuk"
          @click="showHelp = true"
        >
          <HelpCircle :size="18" :stroke-width="2" />
        </button>
      </header>

      <!-- Area tengah: info ringkas swipeable + 4 aksi cepat (satu lapis kartu) -->
      <div class="flex flex-1 flex-col justify-center px-5 py-5">
        <div
          class="select-none"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <p class="text-[11px] font-bold uppercase tracking-wider text-emerald-deep">
            {{ SLIDES[activeSlide].kicker }}
          </p>
          <h1 class="mt-2 whitespace-pre-line text-[26px] font-extrabold leading-[1.15] tracking-tight text-text-primary">
            {{ SLIDES[activeSlide].title }}
          </h1>
          <p class="mt-2.5 text-body leading-relaxed text-text-muted">
            {{ SLIDES[activeSlide].desc }}
          </p>

          <!-- Indikator slide dengan area sentuh nyaman -->
          <div class="mt-4 flex items-center gap-1">
            <button
              v-for="(s, idx) in SLIDES"
              :key="s.kicker"
              type="button"
              :aria-label="`Slide ${idx + 1}`"
              class="flex h-7 items-center px-1"
              @click="activeSlide = idx"
            >
              <span
                class="block h-1.5 rounded-full transition-all duration-200"
                :class="activeSlide === idx ? 'w-6 bg-ink' : 'w-1.5 bg-hairline'"
              />
            </button>
          </div>
        </div>

        <!-- 4 Akses Cepat: 1 lapis ubin datar tanpa kartu ganda -->
        <div class="mt-6">
          <p class="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            Akses cepat setelah masuk
          </p>
          <div class="grid grid-cols-2 gap-2.5">
            <button
              v-for="item in QUICK_ACTIONS"
              :key="item.label"
              type="button"
              class="ds-tap flex min-h-[76px] flex-col justify-between rounded-[20px] bg-canvas p-3.5 text-left"
              @click="openLoginForm(item.next)"
            >
              <div class="flex items-center justify-between">
                <component :is="item.icon" :size="20" :stroke-width="2" class="text-emerald-deep" aria-hidden="true" />
                <ChevronRight :size="15" :stroke-width="2" class="text-text-muted" aria-hidden="true" />
              </div>
              <div class="mt-2.5">
                <p class="text-body font-bold leading-tight text-text-primary">{{ item.label }}</p>
                <p class="mt-0.5 text-[11px] text-text-muted">{{ item.hint }}</p>
              </div>
            </button>
          </div>
        </div>
      </div>

      <!-- Tombol CTA utama di zona jempol -->
      <div class="px-5 pb-7 pt-2">
        <button
          type="button"
          class="ds-btn-primary ds-tap flex w-full items-center justify-center gap-2 rounded-full bg-emerald-deep text-white"
          @click="openLoginForm('/')"
        >
          <LogIn :size="18" :stroke-width="2.1" />
          <span>Masuk Akun Beswan</span>
        </button>

        <p class="mt-3 text-center text-[11px] font-medium text-text-muted">
          Akun terikat pada daftar resmi beswan aktif UNSRAT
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
