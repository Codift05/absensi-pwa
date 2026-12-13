<script setup lang="ts">
import { X } from 'lucide-vue-next'

/** Modal bottom sheet - permukaan kartu putih, radius besar, ala aplikasi native. */
const props = defineProps<{ open: boolean; title?: string }>()
const emit = defineEmits<{ close: [] }>()

/*
 * Mengikuti papan ketik di iOS.
 *
 * Papan ketik iOS tidak memperkecil layar (layout viewport); ia hanya
 * memperkecil bagian yang terlihat (visual viewport), lalu Safari menggeser
 * seluruh tampilan ke atas supaya kolom yang difokus terlihat. Lembar yang
 * dipasang dengan `fixed inset-0` ikut terseret: judulnya melayang di tengah
 * layar, latarnya meleset, dan separuh formulir tertimbun papan ketik.
 *
 * Karena itu tinggi dan posisi lembar diambil langsung dari visualViewport,
 * bukan dari dvh. Hasilnya lembar selalu duduk persis di atas papan ketik dan
 * isinya tetap bisa digulir penuh. Peramban tanpa visualViewport (dan saat
 * render di server) jatuh ke perilaku lama lewat `siap === false`.
 */
const vv = reactive({ siap: false, top: 0, height: 0, papanKetik: false })

function ukurViewport() {
  const v = window.visualViewport
  if (!v) return
  vv.siap = true
  vv.top = Math.round(v.offsetTop)
  vv.height = Math.round(v.height)
  vv.papanKetik = window.innerHeight - v.height > 120
}

function pasangPemantau() {
  const v = window.visualViewport
  if (!v) return
  ukurViewport()
  v.addEventListener('resize', ukurViewport)
  v.addEventListener('scroll', ukurViewport)
}

function lepasPemantau() {
  const v = window.visualViewport
  if (!v) return
  v.removeEventListener('resize', ukurViewport)
  v.removeEventListener('scroll', ukurViewport)
  vv.siap = false
}

watch(() => props.open, (terbuka) => {
  if (!import.meta.client) return
  /* Kunci gulir area konten AppShell selama bottom sheet terbuka. */
  document.documentElement.classList.toggle('ds-scroll-locked', terbuka)
  if (terbuka) pasangPemantau()
  else lepasPemantau()
}, { immediate: true })

onUnmounted(() => {
  if (!import.meta.client) return
  document.documentElement.classList.remove('ds-scroll-locked')
  lepasPemantau()
})

const gayaLapisan = computed(() => (vv.siap
  ? { top: `${vv.top}px`, height: `${vv.height}px`, left: '0px', right: '0px', bottom: 'auto' }
  : undefined))

/* Tanpa papan ketik lembar menyisakan latar di atasnya; dengan papan ketik
   terbuka hampir seluruh sisa ruang dipakai formulir, menyisakan daerah poni
   supaya judulnya tidak tertimpa Dynamic Island. */
const gayaLembar = computed(() => ({
  maxHeight: vv.papanKetik ? 'calc(100% - env(safe-area-inset-top, 0px))' : '86%',
}))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[60] flex items-end justify-center"
      :style="gayaLapisan"
    >
      <!-- Latar gelap dipasang ke layar penuh, bukan ke lapisan: saat papan
           ketik membuka, lapisannya menyusut dan sisa layar akan tampak terang
           sekejap selama animasi papan ketik. -->
      <div class="fixed inset-0 bg-black/35 ds-fade" @click="emit('close')" />

      <div
        class="ds-sheet ds-float relative w-full max-w-[430px] overflow-y-auto no-scrollbar
               bg-surface ds-sheet-up"
        :class="vv.papanKetik ? '' : 'pb-safe'"
        :style="[{ borderRadius: '28px 28px 0 0' }, gayaLembar]"
        role="dialog"
        aria-modal="true"
      >
        <div class="sticky top-0 z-10 bg-surface pt-3 px-5 pb-2 rounded-t-[28px]">
          <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-hairline" />
          <div v-if="title" class="flex items-center justify-between gap-3">
            <h2 class="text-h1 font-bold text-text-primary">{{ title }}</h2>
            <button
              type="button"
              class="ds-tap ds-icon-btn bg-canvas text-text-primary"
              aria-label="Tutup"
              @click="emit('close')"
            >
              <X :size="18" :stroke-width="2.2" />
            </button>
          </div>
        </div>

        <div class="px-5 pb-6 pt-1">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>
