<script setup lang="ts">
import { House, History, FileText, User, LayoutDashboard, CalendarPlus, ClipboardCheck, FileSpreadsheet, QrCode } from 'lucide-vue-next'

/**
 * 4.6 Bilah Navigasi Bawah Melayang (FloatingBottomNav)
 * Kapsul putih mengambang, 4 ikon utama, indikator kapsul pastel pada tab aktif.
 * Seluruh aksi perpindahan berada di Thumb Zone (area bawah layar).
 */
const props = withDefaults(defineProps<{ mode?: 'beswan' | 'bph' }>(), { mode: 'beswan' })

const route = useRoute()

const BESWAN_LEFT = [
  { to: '/', label: 'Beranda', icon: House },
  { to: '/riwayat', label: 'Riwayat', icon: History },
]
const BESWAN_RIGHT = [
  { to: '/izin', label: 'Izin', icon: FileText },
  { to: '/profil', label: 'Profil', icon: User },
]

const BPH = [
  { to: '/bph', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/bph/agenda', label: 'Agenda', icon: CalendarPlus },
  { to: '/bph/verifikasi', label: 'Verifikasi', icon: ClipboardCheck },
  { to: '/bph/laporan', label: 'Laporan', icon: FileSpreadsheet },
]

const isBeswan = computed(() => props.mode === 'beswan')
const isScanActive = computed(() => route.path.startsWith('/scan'))
const slotCount = computed(() => (isBeswan.value ? 5 : BPH.length))

function isActive(to: string): boolean {
  if (to === '/' || to === '/bph') return route.path === to
  return route.path === to || route.path.startsWith(`${to}/`)
}

const activeIndex = computed(() => {
  if (!isBeswan.value) {
    const idx = BPH.findIndex(t => isActive(t.to))
    return idx >= 0 ? idx : 0
  }
  if (isScanActive.value) return 2
  if (isActive('/')) return 0
  if (isActive('/riwayat')) return 1
  if (isActive('/izin')) return 3
  if (isActive('/profil')) return 4
  return 0
})
</script>

<template>
  <nav
    class="absolute left-0 right-0 bottom-0 z-40 px-4 pointer-events-none"
    style="padding-bottom: max(10px, calc(env(safe-area-inset-bottom, 0px) - 18px))"
    aria-label="Navigasi utama"
  >
    <!-- Penutup lembut bertahap tanpa garis putus agar kartu scroll tidak mengintip di bawah dock -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 -top-4 bottom-0"
      style="background: linear-gradient(to bottom, rgba(234, 240, 236, 0) 0%, rgba(234, 240, 236, 0.45) 38%, rgba(234, 240, 236, 0.88) 68%, #EAF0EC 88%)"
    />

    <!-- Apple Liquid Glass Dock: tepat di atas home indicator & tetap terbaca di atas kartu gelap -->
    <div class="pointer-events-auto relative">
      <div
        class="relative grid items-center overflow-hidden rounded-full p-1"
        :class="isBeswan ? 'grid-cols-5' : 'grid-cols-4'"
        style="
          background: linear-gradient(165deg, rgba(255, 255, 255, 0.62) 0%, rgba(240, 249, 245, 0.42) 50%, rgba(255, 255, 255, 0.54) 100%);
          backdrop-filter: blur(14px) saturate(185%) contrast(1.04);
          -webkit-backdrop-filter: blur(14px) saturate(185%) contrast(1.04);
          border: 1px solid rgba(255, 255, 255, 0.85);
          box-shadow:
            0 0 0 0.5px rgba(17, 24, 39, 0.08),
            inset 0 2px 3px rgba(255, 255, 255, 0.95),
            inset 0 -3px 6px rgba(16, 185, 129, 0.12),
            inset 0 -1px 2px rgba(255, 255, 255, 0.75),
            0 8px 24px -6px rgba(17, 24, 39, 0.14);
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

        <!-- Pil aktif ringan (tanpa nested backdrop-filter agar geser 60/120fps <= 100ms) -->
        <span
          v-show="!isBeswan || !isScanActive"
          aria-hidden="true"
          class="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full"
          :style="{
            width: `calc((100% - 8px) / ${slotCount})`,
            transform: `translateX(${activeIndex * 100}%)`,
            willChange: 'transform',
            transition: 'transform 100ms cubic-bezier(0.23, 1, 0.32, 1)',
            background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, rgba(242, 248, 245, 0.92) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: 'inset 0 1.5px 1px rgba(255, 255, 255, 1), 0 3px 10px -2px rgba(17, 24, 39, 0.14)',
          }"
        />

        <template v-if="isBeswan">
          <NuxtLink
            v-for="tab in BESWAN_LEFT"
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
              :class="isActive(tab.to) ? 'bg-[#A3F752] opacity-100' : 'opacity-0'"
            />
          </NuxtLink>

          <!-- Slot tengah kosong untuk tombol Scan QR/PIN melayang -->
          <div aria-hidden="true" />

          <NuxtLink
            v-for="tab in BESWAN_RIGHT"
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
              :class="isActive(tab.to) ? 'bg-[#A3F752] opacity-100' : 'opacity-0'"
            />
          </NuxtLink>
        </template>

        <template v-else>
          <NuxtLink
            v-for="tab in BPH"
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
              :class="isActive(tab.to) ? 'bg-[#A3F752] opacity-100' : 'opacity-0'"
            />
          </NuxtLink>
        </template>
      </div>

      <!-- Tombol tengah Scan QR & PIN (menonjol di atas dock seperti tombol QRIS) -->
      <NuxtLink
        v-if="isBeswan"
        to="/scan"
        class="ds-tap absolute left-1/2 top-1/2 z-20 flex h-[54px] w-[54px] -translate-x-1/2 -translate-y-[62%] items-center justify-center rounded-full ring-[3.5px] ring-white/90 shadow-[0_8px_20px_-4px_rgba(17,24,39,0.35)] transition-transform duration-100"
        :class="isScanActive ? 'bg-[#A3F752] text-[#111111]' : 'bg-ink text-[#A3F752]'"
        aria-label="Scan QR atau masukkan PIN presensi"
      >
        <QrCode :size="24" :stroke-width="2.1" />
      </NuxtLink>
    </div>
  </nav>
</template>
