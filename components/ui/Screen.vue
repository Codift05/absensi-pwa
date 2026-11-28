<script setup lang="ts">
/**
 * Isi satu layar di dalam bingkai aplikasi.
 * Bingkainya sendiri (AppShell) kini hidup di layout supaya bilah navigasi
 * bawah tetap diam saat konten bergeser antar-tab.
 */
withDefaults(defineProps<{
  /** Sisakan ruang bawah untuk FloatingBottomNav */
  withNav?: boolean
  /** Lepas padding samping 20px */
  flush?: boolean
}>(), { withNav: true, flush: false })
</script>

<template>
  <div
    class="flex grow shrink-0 flex-col pt-safe"
    :class="[flush ? '' : 'px-4', withNav ? '' : 'pb-6']"
    :style="withNav ? { paddingBottom: 'calc(84px + max(10px, calc(env(safe-area-inset-bottom, 0px) - 20px)))' } : undefined"
  >
    <slot />
  </div>
</template>
