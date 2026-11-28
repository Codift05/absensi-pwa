<script setup lang="ts">
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  HelpCircle,
} from 'lucide-vue-next'
import { errMessage } from '~/utils/format'

useHead({ title: 'Masuk · Portal Presensi PSKSE UNSRAT' })

const { login } = useAuth()
const toast = useToast()
const route = useRoute()

type Step = 'intro' | 'form'
type RoleTab = 'beswan' | 'bph'

const hasNextParam = computed(() => Boolean(route.query.next))
const step = ref<Step>(hasNextParam.value ? 'form' : 'intro')
const roleTab = ref<RoleTab>('beswan')
const showHelp = ref(false)
const pendingNext = ref<string>(String(route.query.next ?? '/'))

const noReg = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)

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
  <UiScreen :with-nav="false" :flush="true">
    <!-- Layer background penuh ala Canva di mobile agar menyatu melewati status bar & bezel bawah tanpa sekat -->
    <Teleport to="body">
      <div
        v-if="step === 'intro'"
        aria-hidden="true"
        class="pointer-events-none fixed -inset-y-24 inset-x-0 z-0 bg-[#F7F5EE] sm:hidden"
      />
      <div
        v-else
        aria-hidden="true"
        class="pointer-events-none fixed -inset-y-24 inset-x-0 z-0 bg-surface sm:hidden"
      >
        <div class="h-1/2 bg-ink" />
      </div>
    </Teleport>

    <!-- HALAMAN PERTAMA: SPLASH MINIMALIS + ARROW NEXT DI SAMPING -->
    <div
      v-if="step === 'intro'"
      class="flex min-h-full flex-1 flex-col justify-between bg-[#F7F5EE] px-6 pb-8 pt-safe"
    >
      <div />

      <!-- Merek di tengah dengan animasi masuk halus -->
      <div class="ds-rise flex flex-col items-center text-center">
        <img
          src="/icon.svg?v=3"
          alt="Logo Absen PSKSE"
          width="68"
          height="68"
          class="h-[68px] w-[68px] rounded-[20px]"
        >
        <p class="mt-4 text-[34px] font-extrabold tracking-tight leading-none text-ink">
          absen<span class="text-[#8AE934]">.</span>kse
        </p>
      </div>

      <!-- Keterangan resmi di kiri + tombol panah lanjut di kanan -->
      <div class="ds-rise flex items-center justify-between gap-4" style="animation-delay: 80ms">
        <p class="text-[11.5px] leading-relaxed text-text-muted">
          Paguyuban Sabua Karya Salemba Empat<br>
          Universitas Sam Ratulangi Manado
        </p>

        <button
          type="button"
          class="ds-tap flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-ink text-white"
          aria-label="Lanjut ke halaman masuk"
          @click="step = 'form'"
        >
          <ArrowRight :size="20" :stroke-width="2.2" />
        </button>
      </div>
    </div>

    <!-- HALAMAN KEDUA: FORM LOGIN (TANPA OUTLINE) -->
    <div v-else class="flex min-h-full flex-1 flex-col bg-ink pt-safe">
      <!-- Header gelap atas -->
      <div class="px-5 pb-6 pt-3 text-white">
        <button
          type="button"
          class="ds-tap -ml-2 flex h-10 w-10 items-center justify-center rounded-full text-white"
          aria-label="Kembali"
          @click="step = 'intro'"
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

      <!-- Lembar putih utama (tanpa outline/border) -->
      <div class="flex flex-1 flex-col justify-between rounded-t-[28px] bg-surface px-5 pb-7 pt-5">
        <div>
          <!-- Pemilih peran bersih tanpa garis tepi -->
          <div class="grid grid-cols-2 gap-1 rounded-full bg-canvas p-1">
            <button
              type="button"
              class="ds-tap rounded-full py-2.5 text-center text-body font-semibold transition-colors"
              :class="roleTab === 'beswan' ? 'bg-surface text-text-primary shadow-sm' : 'text-text-muted'"
              @click="roleTab = 'beswan'"
            >
              Beswan
            </button>
            <button
              type="button"
              class="ds-tap rounded-full py-2.5 text-center text-body font-semibold transition-colors"
              :class="roleTab === 'bph' ? 'bg-surface text-text-primary shadow-sm' : 'text-text-muted'"
              @click="roleTab = 'bph'"
            >
              Pengurus BPH
            </button>
          </div>

          <!-- Form (memakai ds-input tanpa outline) -->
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
                :placeholder="roleTab === 'bph' ? 'Nomor registrasi pengurus BPH' : 'Contoh: 10343169'"
                class="ds-input"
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
                  class="ds-input pr-12"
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
              class="ds-tap mt-2 flex h-[52px] w-full items-center justify-center rounded-full bg-[#A3F752] text-body font-bold text-[#111111] disabled:opacity-60"
              :disabled="loading"
            >
              <template v-if="loading">Memproses…</template>
              <template v-else>Masuk</template>
            </button>
          </form>

          <p class="mt-5 text-center text-caption text-text-muted">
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

        <div class="mt-6 flex items-center justify-center gap-2 text-[11px] font-medium text-text-muted">
          <span>PSKSE UNSRAT · Periode 2026–2027</span>
          <button
            type="button"
            class="inline-flex items-center text-text-muted hover:text-text-primary"
            aria-label="Panduan masuk akun"
            @click="showHelp = true"
          >
            <HelpCircle :size="14" :stroke-width="2" />
          </button>
        </div>
      </div>
    </div>

    <!-- Bottom Sheet Bantuan -->
    <UiBottomSheet :open="showHelp" title="Panduan Masuk Akun" @close="showHelp = false">
      <div class="space-y-3 text-body text-text-primary">
        <div class="rounded-2xl bg-canvas p-3.5">
          <p class="font-semibold">Nomor Registrasi KSE</p>
          <p class="mt-0.5 text-caption text-text-muted">
            Masuk menggunakan nomor registrasi resmi kamu (contoh: <span class="font-semibold text-text-primary">10343169</span>).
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
