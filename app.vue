<script setup lang="ts">
const direction = useTabTransition()
const scroller = ref<HTMLElement | null>(null)

/** Posisi gulir layar yang sedang ditinggalkan, dibekukan selama transisi. */
function freezeLeaving(el: Element) {
  scroller.value = document.querySelector<HTMLElement>('[data-app-scroll]')
  const top = scroller.value?.scrollTop ?? 0
  ;(el as HTMLElement).style.setProperty('--tab-leave-y', `${-top}px`)
}

/** Layar baru selalu mulai dari atas. */
function resetScroll() {
  const el = scroller.value ?? document.querySelector<HTMLElement>('[data-app-scroll]')
  if (el) el.scrollTop = 0
}

const pageTransition = computed(() => ({
  name: direction.value,
  mode: 'default' as const,
  onBeforeLeave: freezeLeaving,
  onBeforeEnter: resetScroll,
}))

useHead({
  titleTemplate: (t?: string) => (t ? t : 'Portal Presensi & Keaktifan PSKSE UNSRAT'),
})
</script>

<template>
  <div>
    <VitePwaManifest />
    <NuxtLayout>
      <NuxtPage :transition="pageTransition" />
    </NuxtLayout>
    <UiToastHost />
  </div>
</template>
