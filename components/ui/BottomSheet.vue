<script setup lang="ts">
import { X } from 'lucide-vue-next'

/** Modal bottom sheet - permukaan kartu putih, radius besar, ala aplikasi native. */
const props = defineProps<{ open: boolean; title?: string }>()
const emit = defineEmits<{ close: [] }>()

/* Kunci gulir area konten AppShell selama bottom sheet terbuka. */
watch(() => props.open, (v) => {
  if (!import.meta.client) return
  document.documentElement.classList.toggle('ds-scroll-locked', v)
})
onUnmounted(() => {
  if (import.meta.client) document.documentElement.classList.remove('ds-scroll-locked')
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[60] flex items-end justify-center">
      <div class="absolute inset-0 bg-black/35 ds-fade" @click="emit('close')" />

      <div
        class="ds-sheet ds-float relative w-full max-w-[430px] max-h-[86dvh] overflow-y-auto no-scrollbar
               bg-surface ds-sheet-up pb-safe"
        style="border-radius: 28px 28px 0 0"
        role="dialog"
        aria-modal="true"
      >
        <div class="sticky top-0 bg-surface pt-3 px-5 pb-2 rounded-t-[28px]">
          <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-hairline" />
          <div v-if="title" class="flex items-center justify-between gap-3">
            <h2 class="text-h1 font-bold text-text-primary">{{ title }}</h2>
            <button
              type="button"
              class="ds-tap ds-icon-btn bg-canvas text-text-primary"
              aria-label="Tutup"
              @click="emit('close')"
            >
              <X :size="18" :stroke-width="2.2" />
            </button>
          </div>
        </div>

        <div class="px-5 pb-6 pt-1">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>
