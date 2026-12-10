<script setup lang="ts">
import QRCode from 'qrcode'
import { Maximize2, Minimize2, X, Users, CheckCircle2, Clock, Square } from 'lucide-vue-next'
import { errMessage } from '~/utils/format'

/**
 * LAYAR PROYEKTOR - Dynamic QR Code (TOTP 20 detik) + PIN Sesi.
 * Token dihitung 100% di browser panitia; daftar kehadiran langsung
 * diperbarui tiap 5 detik memakai delta fetch.
 */
definePageMeta({ layout: false })

const route = useRoute()
const toast = useToast()
const id = computed(() => String(route.params.id))

const { data, error } = await useFetch(`/api/bph/events/${id.value}/projector`, { lazy: true })

useHead({ title: () => `Layar Presensi · ${data.value?.event.title ?? 'PSKSE UNSRAT'}` })

/* --- Penyelarasan jam server vs klien --- */
const skewMs = ref(0)
if (data.value?.serverTime) skewMs.value = data.value.serverTime - Date.now()

const secret = computed(() => data.value?.totp.secret)
const { token, remaining, progress, start } = useTotp({ secret, period: 20, digits: 8, skewMs })

/* --- Gambar QR --- */
const qrDataUrl = ref('')
watch(token, async (t) => {
  if (!t || !data.value) return
  qrDataUrl.value = await QRCode.toDataURL(`PSKSE:${data.value.event.id}:${t}`, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 720,
    color: { dark: '#111827', light: '#FFFFFF' },
  })
}, { immediate: true })

/* --- Live feed: Smart Polling 5 detik dengan delta fetch --- */
interface Entry {
  id: string; fullName: string; noReg: string; clock: string
  lateMinutes: number; onTime: boolean; points: number; method: string | null
}

const entries = ref<Entry[]>([])
const counts = ref({ hadir: 0, izin: 0, tepat: 0, telat: 0, totalActive: 0 })
const flashId = ref<string | null>(null)
let since: string | null = null
let poll: ReturnType<typeof setInterval> | undefined

async function fetchLive() {
  try {
    const res = await $fetch(`/api/bph/events/${id.value}/live`, {
      query: since ? { since } : undefined,
    })
    counts.value = res.counts
    if (res.entries.length) {
      const fresh = res.entries as Entry[]
      entries.value = [...fresh.slice().reverse(), ...entries.value].slice(0, 60)
      flashId.value = fresh[fresh.length - 1]!.id
      setTimeout(() => { flashId.value = null }, 1400)
    }
    since = res.now
  } catch { /* abaikan galat sesaat */ }
}

/* --- Layar penuh --- */
const isFullscreen = ref(false)
async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen()
      isFullscreen.value = true
    } else {
      await document.exitFullscreen()
      isFullscreen.value = false
    }
  } catch { /* abaikan */ }
}

/* --- Tutup presensi --- */
const closing = ref(false)
async function closeAttendance() {
  if (!confirm('Tutup presensi sekarang? Beswan yang belum hadir tanpa izin disetujui akan ditandai ALFA.')) return
  closing.value = true
  try {
    const res = await $fetch(`/api/bph/events/${id.value}`, { method: 'PATCH', body: { action: 'CLOSE' } })
    toast.success(`Presensi ditutup · ${res.markedIzin} izin, ${res.markedAlfa} alfa.`)
    await navigateTo('/bph/agenda')
  } catch (e) {
    toast.error(errMessage(e))
  } finally {
    closing.value = false
  }
}

const percent = computed(() =>
  counts.value.totalActive ? Math.round((counts.value.hadir / counts.value.totalActive) * 100) : 0,
)

/* Polling hanya berjalan selama layar ini benar-benar dilihat. Saat panitia
   berpindah tab, pengambilan data berhenti dan dilanjutkan lagi begitu
   kembali, dengan satu penyegaran langsung agar tidak ada jeda. Ini memangkas
   pemanggilan fungsi serverless yang sia-sia (kuota Vercel) sekaligus
   menghemat baterai laptop panitia. */
function startPolling() {
  if (poll) return
  poll = setInterval(fetchLive, 5000)
}
function stopPolling() {
  if (poll) clearInterval(poll)
  poll = undefined
}
function onVisibility() {
  if (document.visibilityState === 'visible') {
    fetchLive()
    startPolling()
  } else {
    stopPolling()
  }
}

onMounted(() => {
  start()
  fetchLive()
  startPolling()
  document.addEventListener('fullscreenchange', onFs)
  document.addEventListener('visibilitychange', onVisibility)
})
onUnmounted(() => {
  stopPolling()
  document.removeEventListener('fullscreenchange', onFs)
  document.removeEventListener('visibilitychange', onVisibility)
})
function onFs() { isFullscreen.value = !!document.fullscreenElement }
</script>

<template>
  <div class="h-dvh overflow-y-auto bg-canvas">
    <div v-if="error" class="flex min-h-dvh items-center justify-center p-8 text-center">
      <div>
        <p class="text-h1 font-bold text-text-primary">Agenda tidak dapat dibuka</p>
        <p class="mt-1 text-body text-text-muted">{{ errMessage(error) }}</p>
        <NuxtLink to="/bph/agenda" class="ds-btn-primary ds-tap mt-5 inline-flex">Kembali ke Agenda</NuxtLink>
      </div>
    </div>

    <div
      v-else-if="data"
      class="mx-auto flex min-h-dvh lg:h-dvh lg:overflow-hidden max-w-[1280px] flex-col px-4 lg:px-8"
      style="padding-top: calc(env(safe-area-inset-top, 0px) + 16px); padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 20px)"
    >
      <!-- Kepala (tanpa eyebrow pill di atas judul) -->
      <header class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-caption font-semibold text-emerald-deep">
            {{ data.event.categoryLabel }} · poin penuh +{{ data.event.basePoints }}
          </p>
          <h1 class="mt-0.5 truncate text-[clamp(20px,3vw,36px)] font-extrabold leading-tight text-text-primary">
            {{ data.event.title }}
          </h1>
          <p class="mt-0.5 text-caption text-text-muted">
            {{ data.event.dateLabel }} · mulai {{ data.event.startTime }} WITA
            <template v-if="data.event.location"> · {{ data.event.location }}</template>
          </p>
        </div>

        <div class="flex shrink-0 gap-2">
          <button
            type="button" class="ds-tap ds-icon-btn bg-surface text-text-primary"
            style="width:40px;height:40px"
            :aria-label="isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'"
            @click="toggleFullscreen"
          >
            <component :is="isFullscreen ? Minimize2 : Maximize2" :size="17" :stroke-width="2.2" />
          </button>
          <NuxtLink
            to="/bph/agenda"
            class="ds-tap ds-icon-btn bg-surface text-text-primary"
            style="width:40px;height:40px"
            aria-label="Tutup layar proyektor"
          >
            <X :size="17" :stroke-width="2.2" />
          </NuxtLink>
        </div>
      </header>

      <div class="mt-4 grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <!-- QR + PIN -->
        <section class="ds-card flex min-h-0 flex-col items-center justify-center p-5 lg:p-10" style="border-radius:24px">
          <div class="relative">
            <img
              v-if="qrDataUrl"
              :src="qrDataUrl"
              alt="Kode QR presensi"
              class="h-auto w-full max-w-[min(48vh,420px)] rounded-[20px]"
              style="image-rendering: pixelated"
            >
            <div
              v-else
              class="aspect-square w-[min(48vh,420px)] animate-pulse rounded-[20px] bg-canvas"
            />
          </div>

          <!-- Hitung mundur 20 detik -->
          <div class="mt-4 w-full max-w-[min(48vh,420px)]">
            <div class="flex items-baseline justify-between">
              <p class="text-caption font-semibold text-text-primary">Kode berganti otomatis</p>
              <p class="text-h2 font-extrabold tabular-nums text-emerald-deep">{{ remaining }}s</p>
            </div>
            <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas">
              <div
                class="h-full rounded-full bg-emerald"
                :style="{ width: `${progress * 100}%`, transition: 'width 250ms linear' }"
              />
            </div>
          </div>

          <!-- PIN Sesi (dipisah garis tipis, tanpa kotak mint di dalam kartu putih) -->
          <div class="mt-5 w-full max-w-[min(48vh,420px)] border-t border-hairline pt-4 text-center">
            <p class="text-caption font-medium text-text-muted">
              Tidak bisa memindai? Gunakan PIN Sesi
            </p>
            <p class="mt-1 text-[clamp(28px,4.5vw,44px)] font-extrabold tracking-[0.18em] tabular-nums text-ink">
              {{ data.sessionPin }}
            </p>
          </div>
        </section>

        <!-- Daftar kehadiran langsung -->
        <aside class="flex min-h-0 flex-col gap-3.5">
          <!-- Sepasang statistik bersih tanpa lingkaran pastel -->
          <div class="ds-stat-pair">
            <div class="p-4">
              <p class="flex items-center gap-1.5 text-caption font-medium text-text-muted">
                <Users :size="14" :stroke-width="2" class="text-emerald-deep" aria-hidden="true" />
                Sudah hadir
              </p>
              <p class="ds-figure mt-1">
                <span class="ds-value text-[24px] leading-none">{{ counts.hadir }}</span>
                <span class="ds-unit">dari {{ counts.totalActive }}</span>
              </p>
              <p class="mt-1 text-caption font-semibold text-emerald-deep">
                {{ percent }}% kehadiran
              </p>
            </div>

            <span class="ds-divider" aria-hidden="true" />

            <div class="p-4">
              <p class="flex items-center gap-1.5 text-caption font-medium text-text-muted">
                <Clock :size="14" :stroke-width="2" class="text-amber-ink" aria-hidden="true" />
                Tepat waktu
              </p>
              <p class="ds-figure mt-1">
                <span class="ds-value text-[24px] leading-none">{{ counts.tepat }}</span>
                <span class="ds-unit">orang</span>
              </p>
              <p class="mt-1 text-caption text-text-muted">{{ counts.telat }} terlambat</p>
            </div>
          </div>

          <div class="ds-card flex min-h-0 flex-1 flex-col p-4" style="border-radius:22px">
            <h2 class="mb-2 text-body font-semibold text-text-primary">Presensi Masuk</h2>

            <div class="min-h-0 flex-1 divide-y divide-hairline overflow-y-auto no-scrollbar">
              <TransitionGroup
                enter-active-class="transition duration-300 ease-out"
                enter-from-class="opacity-0 -translate-y-2"
              >
                <div
                  v-for="e in entries"
                  :key="e.id"
                  class="flex items-center gap-3 py-2.5 transition-colors duration-700"
                  :style="flashId === e.id ? 'background:#F4FEE2' : ''"
                >
                  <CheckCircle2
                    :size="17" :stroke-width="2"
                    :style="{ color: e.onTime ? '#111111' : '#B45309' }"
                    class="shrink-0"
                  />
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-caption font-semibold text-text-primary">{{ e.fullName }}</span>
                    <span class="block text-[11px] text-text-muted">{{ e.noReg }} · {{ e.clock }} WITA</span>
                  </span>
                  <span
                    class="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    :style="e.onTime ? 'background:#A3F752;color:#111111' : 'color:#B45309'"
                  >{{ e.onTime ? 'Tepat' : `+${e.lateMinutes}m` }}</span>
                </div>
              </TransitionGroup>

              <p v-if="!entries.length" class="py-8 text-center text-body text-text-muted">
                Menunggu presensi pertama…
              </p>
            </div>

            <button
              type="button"
              class="ds-btn-dark ds-tap mt-4 w-full"
              :disabled="closing"
              @click="closeAttendance"
            >
              <Square :size="16" :stroke-width="2.4" />
              {{ closing ? 'Menutup…' : 'Tutup Presensi & Tandai Alfa' }}
            </button>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>
