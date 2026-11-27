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
  <header class="flex items-center gap-2.5 pt-4 pb-3">
    <button
      v-if="back"
      type="button"
      class="ds-tap ds-icon-btn bg-surface text-text-primary"
      style="width:40px;height:40px"
      aria-label="Kembali"
      @click="goBack(back)"
    >
      <ChevronLeft :size="19" :stroke-width="2.2" />
    </button>

    <div class="min-w-0 flex-1">
      <h1 class="text-[18px] font-bold leading-snug text-text-primary truncate">{{ title }}</h1>
      <p v-if="subtitle" class="text-caption text-text-muted truncate">{{ subtitle }}</p>
    </div>

    <slot name="action" />
  </header>
</template>
