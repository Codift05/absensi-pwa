<script setup lang="ts">
/**
 * 4.4 Grafik Batang Membulat (RoundedBarChart)
 * Batang vertikal dengan ujung atas melengkung penuh, batang terpilih berwarna
 * emerald, dan gelembung putih melayang berisi nilai di atas batang tersebut.
 */
const props = withDefaults(defineProps<{
  items: { label: string; value: number; caption?: string }[]
  /** Satuan yang ditampilkan, mis. "poin" atau "%" */
  unit?: string
  height?: number
  emptyText?: string
  variant?: 'bar' | 'area'
  dark?: boolean
}>(), {
  unit: '',
  height: 96,
  emptyText: 'Belum ada data untuk ditampilkan.',
  variant: 'bar',
  dark: false,
})

const selected = ref<number>(-1)

/** Satuan berupa tanda (%) menempel pada angka. */
const tightUnit = computed(() => !!props.unit && !/^[A-Za-z]/.test(props.unit.trim()))

watchEffect(() => {
  if (props.items.length && (selected.value < 0 || selected.value >= props.items.length)) {
    const lastActive = [...props.items].reverse().findIndex(i => i.value !== 0)
    selected.value = lastActive >= 0 ? props.items.length - 1 - lastActive : props.items.length - 1
  }
})

const max = computed(() => Math.max(1, ...props.items.map(i => Math.abs(i.value))))

function barHeight(v: number): number {
  const ratio = Math.abs(v) / max.value
  return Math.max(18, Math.round(ratio * props.height))
}

/** Nilai negatif ditandai coral; batang aktif memakai limau #A3F752 / coral-ink. */
function barColor(v: number, active: boolean): string {
  if (v < 0) return active ? '#C2410C' : '#FED7AA'
  return active ? '#A3F752' : '#E2E8F0'
}

function fmt(v: number): string {
  const r = Math.round(v * 10) / 10
  return Number.isInteger(r) ? String(r) : String(r).replace('.', ',')
}

/* --- Geometri Area Chart Modern (SVG responsif 300x96) --- */
const SVG_W = 300
const SVG_H = 96
const PAD_X = 28
const PAD_TOP = 24
const PAD_BOT = 12

const areaPoints = computed(() => {
  const list = props.items
  if (!list.length) return []
  const vals = list.map(i => i.value)
  const minV = Math.min(0, ...vals)
  const maxV = Math.max(1, ...vals)
  const span = Math.max(1, maxV - minV)
  const usableW = SVG_W - PAD_X * 2
  const usableH = SVG_H - PAD_TOP - PAD_BOT

  return list.map((item, idx) => {
    const x = list.length === 1 ? SVG_W / 2 : PAD_X + (idx / (list.length - 1)) * usableW
    const y = PAD_TOP + (1 - (item.value - minV) / span) * usableH
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, ...item }
  })
})

const areaLinePath = computed(() => {
  const pts = areaPoints.value
  if (!pts.length) return ''
  if (pts.length === 1) return `M ${pts[0]!.x - 24} ${pts[0]!.y} L ${pts[0]!.x + 24} ${pts[0]!.y}`
  let d = `M ${pts[0]!.x} ${pts[0]!.y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]!
    const p1 = pts[i + 1]!
    const cx = (p0.x + p1.x) / 2
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`
  }
  return d
})

const areaFillPath = computed(() => {
  const pts = areaPoints.value
  if (!pts.length) return ''
  const base = SVG_H - 2
  return `${areaLinePath.value} L ${pts[pts.length - 1]!.x} ${base} L ${pts[0]!.x} ${base} Z`
})
</script>

<template>
  <div v-if="!items.length" class="py-8 text-center text-body" :class="dark ? 'text-white/60' : 'text-text-muted'">
    {{ emptyText }}
  </div>

  <!-- Varian Area Chart Modern -->
  <div v-else-if="variant === 'area'" class="pt-2">
    <div class="relative w-full">
      <svg :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="area-emerald-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" :stop-color="dark ? '#A3F752' : '#A3F752'" :stop-opacity="dark ? 0.16 : 0.28" />
            <stop offset="100%" :stop-color="dark ? '#A3F752' : '#A3F752'" stop-opacity="0" />
          </linearGradient>
        </defs>

        <!-- Garis dasar tipis -->
        <line
          :x1="PAD_X - 8"
          :x2="SVG_W - PAD_X + 8"
          :y1="SVG_H - 2"
          :y2="SVG_H - 2"
          :stroke="dark ? 'rgba(255,255,255,0.1)' : '#DDE5E0'"
          stroke-width="1"
        />

        <!-- Area fill tipis & kurva matte -->
        <path :d="areaFillPath" fill="url(#area-emerald-grad)" />
        <path
          :d="areaLinePath"
          fill="none"
          :stroke="dark ? '#D4D4D8' : '#111111'"
          stroke-width="2"
          stroke-linecap="round"
        />

        <!-- Garis panduan vertikal & titik aktif (tanpa halo glow) -->
        <template v-for="(pt, i) in areaPoints" :key="`pt-${i}`">
          <line
            v-if="selected === i"
            :x1="pt.x"
            :x2="pt.x"
            :y1="pt.y + 5"
            :y2="SVG_H - 2"
            :stroke="dark ? 'rgba(255,255,255,0.16)' : 'rgba(17,17,17,0.18)'"
            stroke-width="1"
          />

          <circle
            :cx="pt.x"
            :cy="pt.y"
            :r="selected === i ? 3.8 : 2.5"
            :fill="selected === i ? (dark ? '#A3F752' : '#111111') : (pt.value < 0 ? '#FB923C' : (dark ? '#A1A1AA' : '#111111'))"
          />

          <text
            v-if="selected === i"
            :x="pt.x"
            :y="pt.y - 12"
            text-anchor="middle"
            class="text-[11px] font-bold tabular-nums"
            :fill="dark ? '#FFFFFF' : '#111827'"
          >
            {{ fmt(pt.value) }}{{ unit ? ` ${unit}` : '' }}
          </text>
        </template>
      </svg>
    </div>

    <!-- Tombol bulan interaktif sejajar titik -->
    <div class="mt-2 grid gap-1" :style="{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }">
      <button
        v-for="(item, i) in items"
        :key="`ab-${item.label}-${i}`"
        type="button"
        class="ds-tap rounded-full py-1.5 text-center text-caption transition-colors duration-150"
        :class="selected === i
          ? (dark ? 'bg-white/12 font-semibold text-white' : 'bg-canvas font-semibold text-ink')
          : (dark ? 'text-white/55 hover:text-white/85' : 'text-text-muted hover:text-ink')"
        :aria-label="`${item.label}: ${fmt(item.value)} ${unit}`"
        :aria-pressed="selected === i"
        @click="selected = i"
      >
        {{ item.label }}
      </button>
    </div>

    <p
      v-if="items[selected]?.caption"
      class="mt-2 text-center text-caption"
      :class="dark ? 'text-white/60' : 'text-text-muted'"
    >
      {{ items[selected]!.label }} · {{ items[selected]!.caption }}
    </p>
  </div>

  <!-- Varian Bar Chart (dipakai BPH Dashboard) -->
  <div v-else class="-mx-1 overflow-x-auto overscroll-x-contain px-1 pt-6 no-scrollbar">
    <div class="flex min-w-full items-end justify-around gap-3 border-b border-hairline pb-2.5" :style="{ height: `${height}px` }">
      <button
        v-for="(item, i) in items"
        :key="`${item.label}-${i}`"
        type="button"
        class="relative flex h-full min-w-[44px] flex-1 flex-col items-center justify-end"
        @click="selected = i"
        :aria-label="`${item.label}: ${fmt(item.value)} ${unit}`"
        :aria-pressed="selected === i"
      >
        <!-- Angka ringkas langsung di atas batang terpilih (tanpa pil hitam menabrak header) -->
        <span
          v-if="selected === i"
          class="mb-1.5 whitespace-nowrap text-caption font-bold tabular-nums text-ink"
        >
          {{ fmt(item.value) }}<span v-if="unit" class="font-medium text-text-muted" :class="tightUnit ? '' : ' ml-0.5'">{{ unit }}</span>
        </span>

        <span
          class="w-full max-w-[16px] rounded-full ds-tap transition-colors duration-150"
          :style="{
            height: `${barHeight(item.value)}px`,
            backgroundColor: barColor(item.value, selected === i),
          }"
        />
      </button>
    </div>

    <div class="mt-2.5 flex min-w-full justify-around gap-3">
      <span
        v-for="(item, i) in items"
        :key="`l-${item.label}-${i}`"
        class="min-w-[44px] flex-1 text-center text-caption"
        :class="selected === i ? 'font-semibold text-ink' : 'text-text-muted'"
      >{{ item.label }}</span>
    </div>

    <p v-if="items[selected]?.caption" class="mt-2.5 text-center text-caption text-text-muted">
      {{ items[selected]!.label }} · {{ items[selected]!.caption }}
    </p>
  </div>
</template>
