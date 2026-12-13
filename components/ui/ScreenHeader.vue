<script setup lang="ts">
import { ChevronLeft } from 'lucide-vue-next'

/*
 * Judul layar yang tetap menempel di atas saat isinya digulir, seperti bilah
 * navigasi aplikasi native.
 *
 * Header ini hidup di dalam UiScreen yang sudah memberi padding samping 16px
 * dan padding atas setinggi safe-area. Supaya latarnya menutup penuh dari tepi
 * ke tepi — termasuk daerah poni / Dynamic Island — margin itu dibatalkan di
 * sini (-mx-4 dan -mt sebesar safe-area), lalu dibayar ulang sebagai padding
 * milik header sendiri. Tanpa itu, isi halaman akan terlihat menyelinap di
 * samping dan di atas header saat digulir.
 */
withDefaults(defineProps<{ title: string; subtitle?: string; back?: boolean | string }>(), { back: false })
const router = useRouter()

function goBack(back: boolean | string) {
  if (typeof back === 'string') return navigateTo(back)
  if (import.meta.client && window.history.length > 1) return router.back()
  return navigateTo('/')
}

/** Garis rambut hanya muncul setelah isinya benar-benar bergeser ke bawah header. */
const stuck = ref(false)
let scroller: HTMLElement | null = null

function onScroll() {
  stuck.value = (scroller?.scrollTop ?? 0) > 2
}

onMounted(() => {
  scroller = document.querySelector<HTMLElement>('[data-app-scroll]')
  scroller?.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})

onBeforeUnmount(() => scroller?.removeEventListener('scroll', onScroll))
</script>

<template>
  <header
    class="sticky top-0 z-30 -mx-4 -mt-[env(safe-area-inset-top,0px)] flex items-center gap-2.5
           bg-canvas px-4 pb-3 transition-shadow duration-200"
    :class="stuck ? 'shadow-[0_1px_0_0_var(--color-hairline)]' : ''"
    style="padding-top: calc(env(safe-area-inset-top, 0px) + 16px)"
  >
    <button
      v-if="back"
      type="button"
      class="ds-tap ds-icon-btn bg-surface text-text-primary"
      style="width:40px;height:40px"
      aria-label="Kembali"
      @click="goBack(back)"
    >
      <ChevronLeft :size="19" :stroke-width="2.2" />
    </button>

    <div class="min-w-0 flex-1">
      <h1 class="text-[18px] font-bold leading-snug text-text-primary truncate">{{ title }}</h1>
      <p v-if="subtitle" class="text-caption text-text-muted truncate">{{ subtitle }}</p>
    </div>

    <slot name="action" />
  </header>
</template>
