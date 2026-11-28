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
        <span
          v-if="status === 'HADIR'"
          class="inline-flex items-center gap-1 rounded-full bg-[#A3F752] px-2 py-0.5 text-[11px] font-bold text-[#111111]"
        >
          {{ att.label }}<template v-if="clock"> · {{ clock }}</template>
        </span>
        <span v-else class="font-semibold" :style="{ color: att.fg }">
          {{ att.label }}
        </span>

        <span v-if="late" class="font-medium text-amber-ink">
          · {{ latenessLabel }}
        </span>

        <span v-if="isIncomplete && !emergencyExempt" class="font-medium text-coral-ink">
          · Tidak tuntas (50%)
        </span>

        <span v-if="emergencyExempt" class="font-medium text-[#111111]">
          · Darurat 1×24 jam
        </span>
      </p>
    </div>

    <p
      class="ds-figure shrink-0 pt-0.5"
      :class="positive ? 'rounded-full bg-[#A3F752] px-2.5 py-1 text-[#111111]' : ''"
    >
      <span
        class="ds-value text-body font-bold"
        :style="{ color: positive ? '#111111' : points < 0 ? '#C2410C' : '#5B6472' }"
      >
        {{ fmtPointsSigned(points) }}
      </span>
      <span class="ds-unit" :class="positive ? '!text-[#111111]/75' : ''">pt</span>
    </p>
  </article>
</template>
