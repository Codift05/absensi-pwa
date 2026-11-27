<script setup lang="ts">
/**
 * Bingkai aplikasi yang tetap terpasang lintas-rute.
 *
 * Hanya isi layar yang ditukar dan dianimasikan; bilah navigasi bawah dan
 * bingkai ponselnya tidak pernah di-render ulang, sehingga tidak ikut
 * bergeser saat berpindah tab.
 */
const route = useRoute()

const navMode = computed<'beswan' | 'bph'>(() => (route.path.startsWith('/bph') ? 'bph' : 'beswan'))
const showNav = computed(() => route.path !== '/login')
</script>

<template>
  <div class="flex h-dvh w-full items-start justify-center overflow-hidden">
    <div
      class="relative w-full max-w-[430px] overflow-hidden bg-canvas
             h-dvh sm:my-6 sm:h-[min(860px,calc(100dvh-3rem))]
             sm:rounded-[36px] sm:shadow-[0_24px_60px_-20px_rgb(17_24_39_/_0.18)]"
    >
      <!-- Satu-satunya area yang menggulir. overflow-x dikunci agar layar yang
           sedang bergeser masuk tidak memunculkan bilah gulir mendatar. -->
      <div
        data-app-scroll
        class="h-full overflow-y-auto overflow-x-hidden overscroll-contain no-scrollbar"
      >
        <main class="relative min-h-full">
          <slot />
        </main>
      </div>

      <UiFloatingBottomNav v-if="showNav" :mode="navMode" />
    </div>
  </div>
</template>
