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

/* Kompensasi bug WebKit iOS PWA standalone (viewport-fit=cover + black-translucent):
   100dvh / bottom:0 berhenti tepat sebelum status-bar height (~47px) di atas bezel bawah. */
function syncStandaloneHeight() {
  if (!import.meta.client) return
  const isStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true
    || window.matchMedia('(display-mode: standalone)').matches
  if (isStandalone && window.innerWidth < 640 && window.screen?.height > window.innerHeight) {
    document.documentElement.style.setProperty('--app-h', `${window.screen.height}px`)
  } else {
    document.documentElement.style.removeProperty('--app-h')
  }
}

onMounted(() => {
  syncStandaloneHeight()
  window.addEventListener('resize', syncStandaloneHeight)
})
onUnmounted(() => {
  if (import.meta.client) window.removeEventListener('resize', syncStandaloneHeight)
})
</script>

<template>
  <div class="pwa-root fixed inset-x-0 top-0 flex w-full items-start justify-center overflow-hidden">
    <div
      class="relative flex w-full max-w-[430px] flex-col overflow-hidden bg-canvas
             h-full sm:my-6 sm:h-[min(860px,calc(100dvh-3rem))]
             sm:rounded-[36px] sm:shadow-[0_24px_60px_-20px_rgb(17_24_39_/_0.18)]"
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
