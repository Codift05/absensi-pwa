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
  <div class="fixed inset-0 z-10 flex w-full items-start justify-center overflow-x-hidden sm:overflow-hidden">
    <div
      class="relative flex w-full max-w-[430px] flex-col h-full
             sm:my-6 sm:h-[min(860px,calc(100dvh-3rem))]
             sm:overflow-hidden sm:rounded-[36px] sm:shadow-[0_24px_60px_-20px_rgb(17_24_39_/_0.18)]"
      :class="showNav ? 'bg-canvas' : 'bg-transparent'"
    >
      <!-- Satu-satunya area yang menggulir; overscroll-none menahan rubber-band bounce di iOS PWA. -->
      <div
        data-app-scroll
        class="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-none no-scrollbar"
      >
        <main class="relative flex grow shrink-0 flex-col">
          <slot />
        </main>
      </div>

      <UiFloatingBottomNav v-if="showNav" :mode="navMode" />
    </div>
  </div>
</template>
