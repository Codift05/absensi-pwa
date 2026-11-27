<script setup lang="ts">
import {
  QrCode, KeyRound, CameraOff, Zap, ZapOff, RotateCcw, PartyPopper,
} from 'lucide-vue-next'
import { errMessage, fmtPoints } from '~/utils/format'

useHead({ title: 'Presensi · Portal Presensi PSKSE UNSRAT' })

const route = useRoute()
const toast = useToast()

type Mode = 'qr' | 'pin'
const mode = ref<Mode>(route.query.mode === 'pin' ? 'pin' : 'qr')

const videoEl = ref<HTMLVideoElement | null>(null)
const cameraError = ref<string | null>(null)
const hasFlash = ref(false)
const flashOn = ref(false)
const submitting = ref(false)
const result = ref<{
  title: string; clock: string; points: number; tierLabel: string; lateMinutes: number
} | null>(null)

const pin = ref<string[]>(['', '', '', '', '', ''])
const pinRefs = ref<HTMLInputElement[]>([])
const pinValue = computed(() => pin.value.join(''))

let scanner: { start: () => Promise<void>; stop: () => void; destroy: () => void
  hasFlash: () => Promise<boolean>; toggleFlash: () => Promise<void> } | null = null

/* ----------------------------------------------------------- Pemindai QR */

async function startScanner() {
  if (!import.meta.client || mode.value !== 'qr' || !videoEl.value) return
  cameraError.value = null

  try {
    const { default: QrScanner } = await import('qr-scanner')

    scanner = new QrScanner(
      videoEl.value,
      (res: { data: string }) => onDecoded(res.data),
      {
        preferredCamera: 'environment',
        highlightScanRegion: false,
        highlightCodeOutline: false,
        maxScansPerSecond: 6,
        returnDetailedScanResult: true,
      },
    ) as unknown as typeof scanner

    await scanner!.start()
    hasFlash.value = await scanner!.hasFlash()
  } catch (e) {
    cameraError.value = errMessage(
      e,
      'Kamera tidak dapat diakses. Berikan izin kamera pada browser, atau gunakan PIN 6 digit.',
    )
  }
}

function stopScanner() {
  try {
    scanner?.stop()
    scanner?.destroy()
  } catch { /* abaikan */ }
  scanner = null
  flashOn.value = false
}

async function toggleFlash() {
  if (!scanner) return
  try {
    await scanner.toggleFlash()
    flashOn.value = !flashOn.value
  } catch { /* abaikan */ }
}

/* --------------------------------------------- Pengiriman presensi (lock) */

let locked = false

async function onDecoded(payload: string) {
  if (locked) return
  locked = true
  stopScanner()
  await submit({ mode: 'QR', payload })
  locked = false
}

async function submitPin() {
  if (locked || pinValue.value.length !== 6) return
  locked = true
  await submit({ mode: 'PIN', pin: pinValue.value })
  locked = false
}

/** Optimistic UI + Double-Submit Lock: tombol terkunci segera setelah dikirim. */
async function submit(body: { mode: 'QR' | 'PIN'; payload?: string; pin?: string }) {
  if (submitting.value) return
  submitting.value = true
  try {
    const res = await $fetch('/api/beswan/checkin', { method: 'POST', body })
    result.value = {
      title: res.event.title,
      clock: res.clock,
      points: res.points,
      tierLabel: res.tierLabel,
      lateMinutes: res.lateMinutes,
    }
    if (import.meta.client && 'vibrate' in navigator) navigator.vibrate?.(60)
    toast.success('Presensi berhasil tercatat.')
  } catch (e) {
    toast.error(errMessage(e, 'Presensi gagal. Coba lagi.'))
    pin.value = ['', '', '', '', '', '']
    if (mode.value === 'qr') setTimeout(startScanner, 600)
  } finally {
    submitting.value = false
  }
}

/* ------------------------------------------------------------- Input PIN */

function onPinInput(i: number, e: Event) {
  const el = e.target as HTMLInputElement
  const digits = el.value.replace(/\D/g, '')

  if (digits.length > 1) {
    // Tempel (paste) seluruh PIN
    digits.slice(0, 6).split('').forEach((d, k) => { pin.value[k] = d })
    pinRefs.value[Math.min(5, digits.length - 1)]?.focus()
  } else {
    pin.value[i] = digits
    if (digits && i < 5) pinRefs.value[i + 1]?.focus()
  }

  if (pinValue.value.length === 6) submitPin()
}

function onPinKey(i: number, e: KeyboardEvent) {
  if (e.key === 'Backspace' && !pin.value[i] && i > 0) {
    pin.value[i - 1] = ''
    pinRefs.value[i - 1]?.focus()
  }
}

/* --------------------------------------------------------------- Siklus */

watch(mode, async (m) => {
  if (m === 'qr') {
    await nextTick()
    startScanner()
  } else {
    stopScanner()
    await nextTick()
    pinRefs.value[0]?.focus()
  }
})

onMounted(() => { if (mode.value === 'qr') startScanner() })
onBeforeUnmount(stopScanner)

function reset() {
  result.value = null
  pin.value = ['', '', '', '', '', '']
  if (mode.value === 'qr') startScanner()
}
</script>

<template>
  <UiScreen>
    <UiScreenHeader title="Presensi Kegiatan" subtitle="Pindai QR panitia atau masukkan PIN sesi" back="/" />

    <!-- Hasil presensi -->
    <template v-if="result">
      <div class="ds-rise flex flex-1 flex-col items-center justify-center text-center">
        <img
          src="/illustrations/checkin-success.webp"
          alt="Presensi berhasil tercatat"
          decoding="async"
          class="h-32 w-32 object-contain pointer-events-none select-none"
        >

        <h2 class="mt-4 text-h1 font-bold text-text-primary">Presensi Tercatat</h2>
        <p class="mt-1 text-body text-text-muted max-w-[30ch]">{{ result.title }}</p>

        <div class="mt-6 w-full ds-card p-5">
          <p class="text-caption font-medium text-text-muted">Poin diperoleh</p>
          <p class="mt-0.5 text-hero font-extrabold text-emerald-deep tabular-nums">
            +{{ fmtPoints(result.points) }}
          </p>

          <div class="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4">
            <div>
              <p class="text-caption text-text-muted">Jam presensi</p>
              <p class="text-h2 font-semibold text-text-primary">{{ result.clock }} WITA</p>
            </div>
            <div>
              <p class="text-caption text-text-muted">Status waktu</p>
              <p
                class="text-h2 font-semibold"
                :style="{ color: result.lateMinutes <= 30 ? '#047857' : '#B45309' }"
              >
                {{ result.lateMinutes <= 30 ? 'Tepat Waktu' : result.tierLabel }}
              </p>
            </div>
          </div>
        </div>

        <div class="mt-5 flex w-full gap-2">
          <NuxtLink to="/" class="ds-btn-primary ds-tap flex-1">
            <PartyPopper :size="18" :stroke-width="2.2" /> Kembali ke Beranda
          </NuxtLink>
          <button type="button" class="ds-btn-ghost ds-tap" aria-label="Pindai lagi" @click="reset">
            <RotateCcw :size="18" :stroke-width="2.2" />
          </button>
        </div>
      </div>
    </template>

    <template v-else>
      <!-- Pemindai QR -->
      <div v-show="mode === 'qr'" class="flex flex-1 flex-col">
        <div
          class="relative mx-auto w-full overflow-hidden bg-ink"
          style="border-radius: 28px; aspect-ratio: 1 / 1"
        >
          <video ref="videoEl" class="h-full w-full object-cover" playsinline muted />

          <!-- Bingkai sudut hijau emerald -->
          <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div class="relative" style="width:68%;aspect-ratio:1/1">
              <span class="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-emerald" />
              <span class="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-emerald" />
              <span class="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-emerald" />
              <span class="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-emerald" />
            </div>
          </div>

          <!-- Galat kamera -->
          <div
            v-if="cameraError"
            class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink px-8 text-center"
          >
            <CameraOff :size="34" :stroke-width="1.8" class="text-white/70" />
            <p class="text-body text-[#D4D4D8]">{{ cameraError }}</p>
            <button type="button" class="ds-btn-ghost ds-tap" @click="startScanner">Coba lagi</button>
          </div>

          <!-- Lampu kilat -->
          <button
            v-if="hasFlash && !cameraError"
            type="button"
            class="ds-tap absolute bottom-4 right-4 ds-icon-pill bg-black/45 text-white backdrop-blur"
            :aria-label="flashOn ? 'Matikan lampu' : 'Nyalakan lampu'"
            @click="toggleFlash"
          >
            <component :is="flashOn ? ZapOff : Zap" :size="18" :stroke-width="2.2" />
          </button>
        </div>

        <p class="mt-4 text-center text-body text-text-muted">
          Arahkan kamera ke QR Code di layar panitia.<br>
          Kode berganti otomatis setiap 20 detik.
        </p>

        <div class="mt-auto pt-6">
          <button type="button" class="ds-btn-dark ds-tap w-full" @click="mode = 'pin'">
            <KeyRound :size="18" :stroke-width="2.2" /> Gunakan PIN 6 Digit
          </button>
        </div>
      </div>

      <!-- Input PIN -->
      <div v-show="mode === 'pin'" class="flex flex-1 flex-col">
        <div class="ds-card p-6 text-center">
          <span class="ds-icon-pill mx-auto bg-tint text-emerald-deep" style="width:56px;height:56px" aria-hidden="true">
            <KeyRound :size="26" :stroke-width="2" />
          </span>
          <h2 class="mt-3 text-h1 font-bold text-text-primary">PIN Sesi Kegiatan</h2>
          <p class="mt-1 text-body text-text-muted">
            Masukkan 6 digit PIN yang dibacakan panitia.
          </p>

          <div class="mt-6 flex justify-between gap-2">
            <input
              v-for="(_, i) in 6"
              :key="i"
              :ref="(el) => { if (el) pinRefs[i] = el as HTMLInputElement }"
              :value="pin[i]"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              class="ds-input h-14 flex-1 px-0 text-center text-h1 font-bold tabular-nums"
              :aria-label="`Digit ke-${i + 1}`"
              @input="onPinInput(i, $event)"
              @keydown="onPinKey(i, $event)"
            >
          </div>

          <button
            type="button"
            class="ds-btn-primary ds-tap mt-5 w-full"
            :disabled="pinValue.length !== 6 || submitting"
            @click="submitPin"
          >
            {{ submitting ? 'Mengirim…' : 'Kirim Presensi' }}
          </button>
        </div>

        <div class="mt-auto pt-6">
          <button type="button" class="ds-btn-ghost ds-tap w-full" @click="mode = 'qr'">
            <QrCode :size="18" :stroke-width="2.2" /> Kembali ke Pemindai QR
          </button>
        </div>
      </div>
    </template>

  </UiScreen>
</template>
