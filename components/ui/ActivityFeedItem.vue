<script setup lang="ts">
import { ATT_STYLE, fmtPointsSigned } from '~/utils/format'

/**
 * Baris Riwayat Agenda: tanggal ringkas di kiri, detail & status berbasis
 * tipografi bersih di tengah, dan perolehan poin di kanan (tanpa dot dekoratif).
 */
const props = defineProps<{
  title: string
  category: string
  categoryLabel: string
  dateLabel: string
  startTime?: string
  status: 'HADIR' | 'IZIN' | 'ALFA'
  clock?: string
  latenessLabel?: string | null
  latenessTier?: string | null
  isIncomplete?: boolean
  emergencyExempt?: boolean
  points: number
  location?: string | null
}>()

const att = computed(() => ATT_STYLE[props.status] ?? ATT_STYLE.ALFA!)
const positive = computed(() => props.points > 0)
const late = computed(() => props.status === 'HADIR' && props.latenessTier && props.latenessTier !== 'TEPAT_WAKTU')
const dayNum = computed(() => props.dateLabel.trim().split(/\s+/)[0] ?? '-')
</script>

<template>
  <article class="flex items-start gap-3.5 px-4 py-3.5">
    <span class="w-6 shrink-0 pt-0.5 text-center text-body font-bold text-text-muted tabular-nums">
      {{ dayNum }}
    </span>

    <div class="min-w-0 flex-1">
      <h3 class="text-body font-semibold text-text-primary leading-snug">{{ title }}</h3>

      <p class="mt-0.5 text-caption text-text-muted">
        {{ categoryLabel }}<template v-if="startTime"> · {{ startTime }} WITA</template>
      </p>

      <p class="mt-1 flex flex-wrap items-center gap-x-1.5 text-caption">
        <span class="font-semibold" :style="{ color: att.fg }">
          {{ att.label }}<template v-if="status === 'HADIR' && clock"> · {{ clock }}</template>
        </span>

        <span v-if="late" class="font-medium text-amber-ink">
          · {{ latenessLabel }}
        </span>

        <span v-if="isIncomplete && !emergencyExempt" class="font-medium text-coral-ink">
          · Tidak tuntas (50%)
        </span>

        <span v-if="emergencyExempt" class="font-medium text-emerald-deep">
          · Darurat 1×24 jam
        </span>
      </p>
    </div>

    <p class="ds-figure shrink-0 pt-0.5">
      <span
        class="ds-value text-body font-bold"
        :style="{ color: positive ? '#047857' : points < 0 ? '#C2410C' : '#5B6472' }"
      >
        {{ fmtPointsSigned(points) }}
      </span>
      <span class="ds-unit">pt</span>
    </p>
  </article>
</template>
