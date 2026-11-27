<script setup lang="ts">
import { IdCard, LockKeyhole, Eye, EyeOff } from 'lucide-vue-next'
import { errMessage } from '~/utils/format'

useHead({ title: 'Masuk · Portal Presensi PSKSE UNSRAT' })

const { login } = useAuth()
const toast = useToast()
const route = useRoute()

const noReg = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)

async function submit() {
  if (loading.value) return
  loading.value = true
  try {
    await login(noReg.value.trim(), password.value)
    await navigateTo(String(route.query.next ?? '/'))
  } catch (e) {
    toast.error(errMessage(e, 'Gagal masuk. Periksa kembali data kamu.'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <UiScreen :with-nav="false">
    <div class="flex flex-1 flex-col justify-center py-8">
      <!-- Medali ilustrasi bulat, mengikuti komposisi Ref2 -->
      <div class="ds-rise flex justify-center">
        <div
          class="flex items-end justify-center overflow-hidden rounded-full bg-tint"
          style="width: 196px; height: 196px"
        >
          <UiSabuaIllustration variant="medallion" :height="196" />
        </div>
      </div>

      <div class="ds-rise mt-6 text-center" style="animation-delay:60ms">
        <h1 class="text-hero font-extrabold text-text-primary">
          Presensi &amp; Keaktifan Beswan
        </h1>
        <p class="mt-2 text-body text-text-muted">
          Paguyuban Sabua Karya Salemba Empat, Universitas Sam Ratulangi Manado.
          Periode 2025/2026.
        </p>
      </div>

      <form class="ds-rise mt-8 space-y-3" style="animation-delay:120ms" @submit.prevent="submit">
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

        <button type="submit" class="ds-btn-primary ds-tap mt-2 w-full" :disabled="loading">
          <template v-if="loading">Memproses…</template>
          <template v-else>Masuk</template>
        </button>
      </form>

      <p class="mt-5 text-center text-caption text-text-muted">
        Akun terikat pada daftar resmi beswan aktif.<br>
        Lupa kata sandi? Hubungi Sekretaris BPH.
      </p>
    </div>
  </UiScreen>
</template>
