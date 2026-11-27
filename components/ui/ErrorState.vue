<script setup lang="ts">
import { RotateCcw } from 'lucide-vue-next'
import { errMessage } from '~/utils/format'

/**
 * Keadaan galat: menyebut apa yang gagal dan satu tindakan untuk memulihkannya,
 * bukan sekadar "terjadi kesalahan".
 */
const props = defineProps<{
  error: unknown
  /** Apa yang sedang dimuat saat gagal, mis. "ringkasan keaktifan" */
  what: string
  retrying?: boolean
}>()

const emit = defineEmits<{ retry: [] }>()

const offline = ref(false)
onMounted(() => {
  offline.value = !navigator.onLine
  window.addEventListener('online', sync)
  window.addEventListener('offline', sync)
})
onUnmounted(() => {
  window.removeEventListener('online', sync)
  window.removeEventListener('offline', sync)
})
function sync() { offline.value = !navigator.onLine }

const reason = computed(() =>
  offline.value
    ? `Perangkat sedang tidak terhubung internet, sehingga ${props.what} belum bisa dimuat.`
    : `Server tidak membalas saat memuat ${props.what}. ${errMessage(props.error, '')}`.trim(),
)
</script>

<template>
  <div class="ds-card flex flex-col items-center gap-1.5 px-5 py-6 text-center">
    <img
      src="/illustrations/error-offline.webp"
      alt=""
      aria-hidden="true"
      decoding="async"
      class="h-20 w-20 object-contain pointer-events-none select-none"
    >

    <h3 class="mt-0.5 text-body font-semibold text-text-primary">Gagal memuat data</h3>
    <p class="text-caption text-text-muted max-w-[34ch]">{{ reason }}</p>

    <button type="button" class="ds-btn-ghost ds-tap mt-2" :disabled="retrying" @click="emit('retry')">
      <RotateCcw :size="16" :stroke-width="2.2" />
      {{ retrying ? 'Memuat ulang…' : 'Muat ulang' }}
    </button>
  </div>
</template>
