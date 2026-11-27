<script setup lang="ts">
import { STATUS_STYLE, fmtPoints, type ActivityStatus } from '~/utils/format'

const props = defineProps<{ status: ActivityStatus; percent?: number }>()
const s = computed(() => STATUS_STYLE[props.status])
const label = computed(() => {
  const raw = s.value.label.toLowerCase()
  return raw.charAt(0).toUpperCase() + raw.slice(1)
})
</script>

<template>
  <span
    class="inline-flex items-center rounded-full px-2.5 py-1 text-caption font-semibold whitespace-nowrap tabular-nums"
    :style="{ backgroundColor: s.bg, color: s.fg }"
  >
    {{ label }}<template v-if="percent !== undefined"> · {{ fmtPoints(percent) }}%</template>
  </span>
</template>
