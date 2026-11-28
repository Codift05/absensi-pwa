<script setup lang="ts">
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  QrCode,
} from 'lucide-vue-next'
import { errMessage } from '~/utils/format'

useHead({ title: 'Masuk · Portal Presensi PSKSE UNSRAT' })

const { login } = useAuth()
const toast = useToast()
const route = useRoute()

type Step = 'welcome' | 'form'
type RoleTab = 'beswan' | 'bph'

const hasNextParam = computed(() => Boolean(route.query.next))
const step = ref<Step>(hasNextParam.value ? 'form' : 'welcome')
const roleTab = ref<RoleTab>('beswan')
const showHelp = ref(false)
const pendingNext = ref<string>(String(route.query.next ?? '/'))

const noReg = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)

function openForm(role: RoleTab = 'beswan') {
  roleTab.value = role
  step.value = 'form'
}

async function submit() {
  if (loading.value) return
  loading.value = true
  try {
    await login(noReg.value.trim(), password.value)
    await navigateTo(pendingNext.value || (roleTab.value === 'bph' ? '/bph' : '/'))
  } catch (e) {
    toast.error(errMessage(e, 'Gagal masuk. Periksa kembali data kamu.'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <UiScreen :with-nav="false" :flush="true" class="!pb-0">
    <!-- TAHAP 1: WELCOME SCREEN GELAP MINIMALIS -->
    <div
      v-if="step === 'welcome'"
      class="relative flex min-h-full flex-1 flex-col justify-between overflow-hidden bg-ink px-6 pb-9 pt-safe text-white"
    >
      <!-- Baris atas -->
      <div class="relative z-10 flex items-center justify-between pt-4">
        <div class="flex items-center gap-2">
          <img
            src="/icon.svg?v=2"
            alt="Absen PSKSE"
            width="28"
            height="28"
            class="h-7 w-7 rounded-lg"
          >
          <span class="text-body font-bold tracking-tight text-white">absen.kse</span>
        </div>

        <button
          type="button"
          class="ds-tap flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/85"
          aria-label="Bantuan masuk"
          @click="showHelp = true"
        >
          <HelpCircle :size="18" :stroke-width="2" />
        </button>
      </div>

      <!-- Visual garis tren + 3 medali fitur mengambang -->
      <div class="relative my-4 flex flex-1 items-center justify-center" aria-hidden="true">
        <svg viewBox="0 0 320 220" class="w-full max-w-[320px] overflow-visible">
          <path
            d="M -10 150 L 38 92 L 64 134 L 124 24 L 188 188 L 244 74 L 330 120"
            fill="none"
            stroke="#34D399"
            stroke-width="3.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>

        <!-- Medali 1: Scan QR -->
        <div
          class="absolute left-6 top-14 flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-white/10 backdrop-blur-md"
        >
          <QrCode :size="26" :stroke-width="1.9" class="text-[#34D399]" />
        </div>

        <!-- Medali 2: Hadir / Check -->
        <div
          class="absolute right-8 top-4 flex h-14 w-14 items-center justify-center rounded-full border border-white/15 bg-white/10 backdrop-blur-md"
        >
          <Check :size="24" :stroke-width="2.4" class="text-white" />
        </div>

        <!-- Medali 3: Kode PIN -->
        <div
          class="absolute bottom-12 right-12 flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-white/10 backdrop-blur-md"
        >
          <KeyRound :size="24" :stroke-width="1.9" class="text-[#FDE68A]" />
        </div>
      </div>

      <!-- Teks utama & CTA bawah -->
      <div class="ds-rise relative z-10">
        <h1 class="text-[32px] font-extrabold leading-[1.1] tracking-tight text-white">
          Presensi cepat<br>
          untuk beswan<br>
          PSKSE UNSRAT.
        </h1>
        <p class="mt-3 max-w-[290px] text-body leading-relaxed text-white/65">
          Catat kehadiran lewat QR atau PIN dan pantau poin keaktifan dalam satu tempat.
        </p>

        <button
          type="button"
          class="ds-tap mt-7 flex h-[52px] w-full items-center justify-center rounded-full bg-[#34D399] text-body font-bold text-ink"
          @click="openForm('beswan')"
        >
          Masuk
        </button>

        <button
          type="button"
          class="ds-tap mt-3 flex h-11 w-full items-center justify-center text-body font-semibold text-white/85"
          @click="showHelp = true"
        >
          Panduan masuk akun
        </button>
      </div>
    </div>

    <!-- TAHAP 2: FORM LOGIN (HEADER GELAP + LEMBAR PUTIH) -->
    <div v-else class="flex min-h-full flex-1 flex-col bg-ink pt-safe">
      <!-- Header gelap atas -->
      <div class="px-5 pb-6 pt-3 text-white">
        <button
          type="button"
          class="ds-tap -ml-2 flex h-10 w-10 items-center justify-center rounded-full text-white"
          aria-label="Kembali"
          @click="step = 'welcome'"
        >
          <ArrowLeft :size="22" :stroke-width="2" />
        </button>

        <h1 class="mt-3 text-[26px] font-extrabold leading-tight tracking-tight text-white">
          Masuk Akun
        </h1>
        <p class="mt-1 text-caption text-white/65">
          Presensi &amp; monitoring keaktifan PSKSE UNSRAT
        </p>
      </div>

      <!-- Lembar putih utama -->
      <div class="flex flex-1 flex-col justify-between rounded-t-[28px] bg-surface px-5 pb-7 pt-2">
        <div>
          <!-- Tab garis bawah: Beswan / Pengurus BPH -->
          <div class="grid grid-cols-2 border-b border-hairline">
            <button
              type="button"
              class="ds-tap relative py-3.5 text-center text-body font-semibold transition-colors"
              :class="roleTab === 'beswan' ? 'text-text-primary' : 'text-text-muted'"
              @click="roleTab = 'beswan'"
            >
              Beswan
              <span
                v-if="roleTab === 'beswan'"
                class="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-ink"
              />
            </button>
            <button
              type="button"
              class="ds-tap relative py-3.5 text-center text-body font-semibold transition-colors"
              :class="roleTab === 'bph' ? 'text-text-primary' : 'text-text-muted'"
              @click="roleTab = 'bph'"
            >
              Pengurus BPH
              <span
                v-if="roleTab === 'bph'"
                class="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-ink"
              />
            </button>
          </div>

          <!-- Form -->
          <form class="mt-6 space-y-4" @submit.prevent="submit">
            <div>
              <label for="noreg" class="mb-1.5 block text-caption font-semibold text-text-primary">
                Nomor Registrasi KSE
              </label>
              <input
                id="noreg"
                v-model="noReg"
                type="text"
                inputmode="text"
                autocomplete="username"
                required
                :placeholder="roleTab === 'bph' ? 'Nomor registrasi pengurus BPH' : 'Contoh: KSE-2025-001'"
                class="w-full rounded-[14px] border border-hairline bg-surface px-4 py-3.5 text-body text-text-primary placeholder:text-text-muted/70 focus:border-emerald focus:outline-none"
              >
            </div>

            <div>
              <label for="pw" class="mb-1.5 block text-caption font-semibold text-text-primary">
                Kata Sandi
              </label>
              <div class="relative">
                <input
                  id="pw"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="current-password"
                  required
                  placeholder="Masukkan kata sandi"
                  class="w-full rounded-[14px] border border-hairline bg-canvas/60 px-4 py-3.5 pr-12 text-body text-text-primary placeholder:text-text-muted/70 focus:border-emerald focus:bg-surface focus:outline-none"
                >
                <button
                  type="button"
                  class="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-text-muted"
                  :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
                  @click="showPassword = !showPassword"
                >
                  <component :is="showPassword ? EyeOff : Eye" :size="18" :stroke-width="2" />
                </button>
              </div>
            </div>

            <button
              type="submit"
              class="ds-tap mt-3 flex h-[52px] w-full items-center justify-center rounded-full bg-[#34D399] text-body font-bold text-ink disabled:opacity-60"
              :disabled="loading"
            >
              <template v-if="loading">Memproses…</template>
              <template v-else>Masuk</template>
            </button>
          </form>
        </div>

        <p class="mt-6 text-center text-caption text-text-muted">
          Lupa kata sandi?
          <button
            type="button"
            class="font-semibold text-emerald-deep"
            @click="showHelp = true"
          >
            Hubungi Sekretaris BPH
          </button>
        </p>
      </div>
    </div>

    <!-- Bottom Sheet Bantuan -->
    <UiBottomSheet :open="showHelp" title="Panduan Masuk Akun" @close="showHelp = false">
      <div class="space-y-3 text-body text-text-primary">
        <div class="rounded-2xl bg-canvas p-3.5">
          <p class="font-semibold">Nomor Registrasi KSE</p>
          <p class="mt-0.5 text-caption text-text-muted">
            Masuk menggunakan nomor registrasi resmi kamu (contoh: <span class="font-semibold text-text-primary">KSE-2025-001</span>).
          </p>
        </div>
        <div class="rounded-2xl bg-canvas p-3.5">
          <p class="font-semibold">Bantuan Kata Sandi</p>
          <p class="mt-0.5 text-caption text-text-muted">
            Jika lupa atau belum menerima kata sandi, hubungi Sekretaris BPH PSKSE UNSRAT untuk reset akun.
          </p>
        </div>
      </div>
    </UiBottomSheet>
  </UiScreen>
</template>
