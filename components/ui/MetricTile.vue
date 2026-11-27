<script setup lang="ts">
import type { Component } from 'vue'

/**
 * 4.3 Kartu Ringkasan 2x2 (MetricTileGrid), satu kotak.
 * Kartu putih radius 20px + garis tepi tipis, ikon bulat pastel 40x40.
 *
 * Hierarki angka mengikuti Ref2: nilai tebal berukuran besar, satuannya kecil
 * dan redup di sampingnya, sehingga mata menangkap angkanya lebih dulu.
 */
const props = withDefaults(defineProps<{
  icon: Component
  label: string
  value: string | number
  /** Satuan kecil di samping angka, mis. "%" atau "/ 8" */
  unit?: string
  sub?: string
  tint?: string
  fg?: string
  to?: string
}>(), { tint: '#D1FAE5', fg: '#047857' })

/** Satuan berupa tanda (%, °) menempel pada angka; satuan berupa kata diberi jarak. */
const tightUnit = computed(() => !!props.unit && !/^[A-Za-z/]/.test(props.unit.trim()))
</script>

<template>
  <component
    :is="to ? resolveComponent('NuxtLink') : 'div'"
    :to="to"
    class="ds-card ds-tap block p-4"
  >
    <span class="ds-icon-pill mb-3" :style="{ backgroundColor: tint, color: fg }" aria-hidden="true">
      <component :is="icon" :size="20" :stroke-width="2" />
    </span>

    <p class="text-caption font-medium text-text-muted">{{ label }}</p>

    <p class="ds-figure mt-1">
      <span class="ds-value text-h1">{{ value }}</span>
      <span v-if="unit" :class="tightUnit ? 'ds-unit-tight' : 'ds-unit'">{{ unit }}</span>
    </p>

    <p v-if="sub" class="mt-1 text-caption text-text-muted">{{ sub }}</p>
  </component>
</template>
