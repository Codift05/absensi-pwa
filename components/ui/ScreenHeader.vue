<script setup lang="ts">
import { ChevronLeft } from 'lucide-vue-next'

withDefaults(defineProps<{ title: string; subtitle?: string; back?: boolean | string }>(), { back: false })
const router = useRouter()

function goBack(back: boolean | string) {
  if (typeof back === 'string') return navigateTo(back)
  if (import.meta.client && window.history.length > 1) return router.back()
  return navigateTo('/')
}
</script>

<template>
  <header class="flex items-center gap-3 pt-5 pb-4">
    <button
      v-if="back"
      type="button"
      class="ds-tap ds-icon-btn bg-surface text-text-primary"
      aria-label="Kembali"
      @click="goBack(back)"
    >
      <ChevronLeft :size="20" :stroke-width="2.2" />
    </button>

    <div class="min-w-0 flex-1">
      <h1 class="text-h1 font-bold text-text-primary truncate">{{ title }}</h1>
      <p v-if="subtitle" class="text-caption text-text-muted truncate">{{ subtitle }}</p>
    </div>

    <slot name="action" />
  </header>
</template>
