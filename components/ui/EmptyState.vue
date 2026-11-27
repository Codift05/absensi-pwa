<script setup lang="ts">
import { Inbox } from 'lucide-vue-next'
import type { Component } from 'vue'

const props = withDefaults(defineProps<{
  icon?: Component
  title: string
  description?: string
  illustration?: 'default' | 'radar' | 'none'
}>(), {
  icon: undefined,
  illustration: 'default',
})

const imgSrc = computed(() => {
  if (props.illustration === 'radar') return '/illustrations/empty-radar-clean.webp'
  if (props.illustration === 'default') return '/illustrations/empty-state.webp'
  return null
})
</script>

<template>
  <div class="ds-card flex flex-col items-center gap-2 px-6 py-9 text-center">
    <img
      v-if="imgSrc"
      :src="imgSrc"
      alt=""
      aria-hidden="true"
      decoding="async"
      class="h-24 w-24 object-contain pointer-events-none select-none"
    >
    <span v-else class="ds-icon-pill bg-tint text-emerald-deep" style="width:52px;height:52px" aria-hidden="true">
      <component :is="icon ?? Inbox" :size="24" :stroke-width="2" />
    </span>
    <h3 class="mt-1 text-h2 font-semibold text-text-primary">{{ title }}</h3>
    <p v-if="description" class="text-body text-text-muted max-w-[28ch]">{{ description }}</p>
    <slot />
  </div>
</template>
