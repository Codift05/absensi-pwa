<script setup lang="ts">
/**
 * Ilustrasi 2D editorial presensi berbasis HP + Scan QR Dinamis.
 * Memakai aset WebP transparan ringan di public/illustrations/ agar menyatu
 * mulus dengan permukaan kartu hijau mint (#D1FAE5).
 */
const props = withDefaults(defineProps<{
  height?: number
  /**
   * "band"     : pita lebar di dalam Hero Card Beranda (bawaan).
   * "medallion": versi 1:1 untuk medali bulat halaman Login.
   */
  variant?: 'band' | 'medallion'
}>(), { height: 136, variant: 'band' })

const src = computed(() =>
  props.variant === 'medallion'
    ? '/illustrations/login-checkin-medallion.webp'
    : '/illustrations/hero-checkin-phone.webp',
)

const alt = computed(() =>
  props.variant === 'medallion'
    ? 'Ilustrasi ponsel presensi QR dan kartu keaktifan beswan'
    : 'Ilustrasi ponsel memindai kode QR presensi kegiatan',
)
</script>

<template>
  <div
    class="flex items-center justify-center overflow-hidden select-none"
    :class="variant === 'medallion' ? 'w-full' : 'shrink-0'"
    :style="{ height: `${height}px` }"
  >
    <img
      :src="src"
      :alt="alt"
      :width="variant === 'medallion' ? 196 : 160"
      :height="height"
      fetchpriority="high"
      decoding="async"
      class="h-full w-auto object-contain pointer-events-none"
      :class="variant === 'medallion' ? 'w-full p-1.5' : ''"
    >
  </div>
</template>
