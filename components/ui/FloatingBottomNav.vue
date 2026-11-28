<script setup lang="ts">
import { House, History, FileText, User, LayoutDashboard, CalendarPlus, ClipboardCheck, FileSpreadsheet } from 'lucide-vue-next'

/**
 * 4.6 Bilah Navigasi Bawah Melayang (FloatingBottomNav)
 * Kapsul putih mengambang, 4 ikon utama, indikator kapsul pastel pada tab aktif.
 * Seluruh aksi perpindahan berada di Thumb Zone (area bawah layar).
 */
const props = withDefaults(defineProps<{ mode?: 'beswan' | 'bph' }>(), { mode: 'beswan' })

const route = useRoute()

const BESWAN = [
  { to: '/', label: 'Beranda', icon: House },
  { to: '/riwayat', label: 'Riwayat', icon: History },
  { to: '/izin', label: 'Ajukan Izin', icon: FileText },
  { to: '/profil', label: 'Profil', icon: User },
]

const BPH = [
  { to: '/bph', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/bph/agenda', label: 'Agenda', icon: CalendarPlus },
  { to: '/bph/verifikasi', label: 'Verifikasi', icon: ClipboardCheck },
  { to: '/bph/laporan', label: 'Laporan', icon: FileSpreadsheet },
]

const tabs = computed(() => (props.mode === 'bph' ? BPH : BESWAN))

function isActive(to: string): boolean {
  if (to === '/' || to === '/bph') return route.path === to
  return route.path === to || route.path.startsWith(`${to}/`)
}

const activeIndex = computed(() => {
  const idx = tabs.value.findIndex(t => isActive(t.to))
  return idx >= 0 ? idx : 0
})
</script>

<template>
  <nav
    class="absolute left-0 right-0 bottom-0 z-40 px-4 pointer-events-none"
    style="padding-bottom: max(8px, calc(env(safe-area-inset-bottom) - 18px))"
    aria-label="Navigasi utama"
  >
    <!-- Apple Liquid Glass Dock: tepat di atas home indicator & tetap terbaca di atas kartu gelap -->
    <div
      class="pointer-events-auto relative grid grid-cols-4 items-center overflow-hidden rounded-full p-1"
      style="
        background: linear-gradient(165deg, rgba(255, 255, 255, 0.62) 0%, rgba(240, 249, 245, 0.42) 50%, rgba(255, 255, 255, 0.54) 100%);
        backdrop-filter: blur(14px) saturate(185%) contrast(1.04);
        -webkit-backdrop-filter: blur(14px) saturate(185%) contrast(1.04);
        border: 1px solid rgba(255, 255, 255, 0.85);
        box-shadow:
          0 0 0 0.5px rgba(17, 24, 39, 0.09),
          inset 0 2px 3px rgba(255, 255, 255, 0.95),
          inset 0 -3px 6px rgba(16, 185, 129, 0.14),
          inset 0 -1px 2px rgba(255, 255, 255, 0.75),
          0 16px 36px -8px rgba(17, 24, 39, 0.24);
      "
    >
      <!-- Kilau refraksi kaca di tepi atas & bawah -->
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white to-transparent opacity-95"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-8 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-emerald/35 to-transparent"
      />

      <!-- Pil aktif efek lensa mutiara kaca iOS yang meluncur & memantul halus -->
      <span
        aria-hidden="true"
        class="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full"
        :style="{
          width: `calc((100% - 8px) / ${tabs.length})`,
          transform: `translateX(${activeIndex * 100}%)`,
          transition: 'transform 360ms cubic-bezier(0.34, 1.28, 0.64, 1)',
          background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(242, 248, 245, 0.84) 100%)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(255, 255, 255, 0.95)',
          boxShadow: 'inset 0 1.5px 1px rgba(255, 255, 255, 1), inset 0 -1.5px 2px rgba(16, 185, 129, 0.08), 0 4px 14px -2px rgba(17, 24, 39, 0.14), 0 1px 3px rgba(17, 24, 39, 0.06)',
        }"
      />

      <NuxtLink
        v-for="tab in tabs"
        :key="tab.to"
        :to="tab.to"
        class="ds-tap relative z-10 flex flex-col items-center justify-center gap-0.5 rounded-full py-1 transition-colors duration-200"
        :class="isActive(tab.to) ? 'text-ink' : 'text-[#27272A]/80 hover:text-ink'"
        :aria-current="isActive(tab.to) ? 'page' : undefined"
      >
        <component
          :is="tab.icon"
          :size="19"
          :stroke-width="isActive(tab.to) ? 2.3 : 1.9"
          class="transition-transform duration-200 ease-out"
          :class="isActive(tab.to) ? 'scale-105' : ''"
        />
        <span
          class="text-[10.5px] leading-tight"
          :class="isActive(tab.to) ? 'font-bold text-ink' : 'font-semibold'"
        >{{ tab.label }}</span>
        <span
          aria-hidden="true"
          class="h-1 w-1 rounded-full transition-opacity duration-200"
          :class="isActive(tab.to) ? 'bg-emerald-deep opacity-100' : 'opacity-0'"
        />
      </NuxtLink>
    </div>
  </nav>
</template>
