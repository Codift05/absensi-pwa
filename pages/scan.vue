<script setup lang="ts">
import {
  QrCode, KeyRound, CameraOff, Zap, ZapOff, RotateCcw, PartyPopper, Info, Clock, MapPin, Check,
} from 'lucide-vue-next'
import { errMessage, fmtPoints } from '~/utils/format'

useHead({ title: 'Presensi · Portal Presensi PSKSE UNSRAT' })

const route = useRoute()
const toast = useToast()

type Mode = 'qr' | 'pin'
const mode = ref<Mode>(route.query.mode === 'pin' ? 'pin' : 'qr')

const videoEl = ref<HTMLVideoElement | null>(null)
const cameraError = ref<string | null>(null)
/** Penolakan yang tidak akan berubah walau dipindai ulang (sudah hadir, sesi ditutup). */
const blockedReason = ref<string | null>(null)
const hasFlash = ref(false)
const flashOn = ref(false)
const submitting = ref(false)
const locating = ref(false)
const result = ref<{
  title: string; clock: string; points: number; tierLabel: string; lateMinutes: number; distanceMeters: number | null
} | null>(null)

function currentWitaTime(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Makassar',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date())
}

const arrivedAt = ref(currentWitaTime())
const maxTime = ref(currentWitaTime())

/*
 * Jam masuk harus ditetapkan LEBIH DULU, baik pada jalur PIN maupun QR.
 * Papan PIN terkunci dan kamera tidak dinyalakan sampai langkah ini selesai.
 *
 * Kolom jam terisi otomatis dengan jam sekarang, sehingga sangat mudah
 * terlewat: beswan yang sudah datang sejak awal tetapi baru teringat mengisi
 * presensi akan langsung memindai atau mengetik PIN, dan sistem mencatatnya
 * terlambat sekian puluh menit. Satu langkah sadar di depan membuat jam yang
 * tercatat adalah jam ia benar-benar tiba, bukan jam ia teringat.
 *
 * Kamera sengaja baru dinyalakan sesudahnya, bukan sekadar hasilnya ditahan:
 * kamera yang sudah menyala mengundang orang untuk langsung mengarahkannya ke
 * QR, dan langkah jam akan terlewat persis seperti sebelumnya.
 */
const jamDitetapkan = ref(false)
const jamDisentuh = ref(false)

/**
 * Jendela kamera sedang menunggu langkah 1, bukan sedang rusak atau ditolak.
 * Keadaan ini tampil sebagai panel terang yang lebih pendek, bukan kotak hitam
 * seukuran penuh: kotak hitam kosong terbaca seperti kamera yang mati total dan
 * memakan hampir seluruh layar tanpa menyampaikan apa pun.
 */
const kameraMenunggu = computed(() => !jamDitetapkan.value && !cameraError.value && !blockedReason.value)

/** Empat sudut bingkai bidik; warnanya ditentukan saat dirender. */
const SUDUT_BIDIK = [
  { kelas: 'left-0 top-0 rounded-tl-2xl border-l-4 border-t-4' },
  { kelas: 'right-0 top-0 rounded-tr-2xl border-r-4 border-t-4' },
  { kelas: 'bottom-0 left-0 rounded-bl-2xl border-b-4 border-l-4' },
  { kelas: 'bottom-0 right-0 rounded-br-2xl border-b-4 border-r-4' },
]

function requestGeo(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!import.meta.client || !('geolocation' in navigator)) {
      reject(new Error('Browser ini tidak mendukung lokasi GPS.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Izin lokasi ditolak. Aktifkan izin lokasi browser agar dapat presensi di kegiatan ini.'))
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Waktu tunggu GPS habis. Pastikan GPS aktif lalu coba lagi.'))
        } else {
          reject(new Error('Lokasi tidak dapat dibaca saat ini. Coba lagi di area yang lebih terbuka.'))
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    )
  })
}

const pin = ref<string[]>(['', '', '', '', '', ''])
const pinRefs = ref<HTMLInputElement[]>([])
const pinValue = computed(() => pin.value.join(''))

let scanner: { start: () => Promise<void>; stop: () => void; destroy: () => void
  hasFlash: () => Promise<boolean>; toggleFlash: () => Promise<void> } | null = null

/* ----------------------------------------------------------- Pemindai QR */

async function startScanner() {
  if (!import.meta.client || mode.value !== 'qr' || !videoEl.value) return
  if (blockedReason.value || !jamDitetapkan.value) return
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

/* QR panitia tetap terpampang di layar selama 20 detik. Tanpa penjagaan di bawah,
   pemindai yang dihidupkan ulang setelah gagal akan langsung membaca kode yang
   sama, mengirim ulang, dan gagal lagi; beswan melihat pesan galat yang sama
   bertumpuk terus-menerus. Satu payload karena itu hanya diproses sekali. */
let lastPayload: string | null = null

/** Status yang tidak akan berubah walau dipindai berapa kali pun. */
const TERMINAL_STATUS = new Set([409, 423])

function statusOf(e: unknown): number {
  const a = e as { statusCode?: number; response?: { status?: number }; data?: { statusCode?: number } }
  return a?.statusCode ?? a?.response?.status ?? a?.data?.statusCode ?? 0
}

async function onDecoded(payload: string) {
  if (locked || blockedReason.value || !jamDitetapkan.value || payload === lastPayload) return
  lastPayload = payload
  locked = true
  stopScanner()
  await submit({ mode: 'QR', payload })
  locked = false
}

async function submitPin() {
  if (locked || pinValue.value.length !== 6 || !jamDitetapkan.value) return
  locked = true
  await submit({ mode: 'PIN', pin: pinValue.value })
  locked = false
}

/** Optimistic UI + Double-Submit Lock: tombol terkunci segera setelah dikirim. */
async function submit(body: { mode: 'QR' | 'PIN'; payload?: string; pin?: string }) {
  if (submitting.value) return
  submitting.value = true
  maxTime.value = currentWitaTime()
  const payloadBase = { ...body, arrivedAt: arrivedAt.value || maxTime.value }

  const send = (coords?: { latitude: number; longitude: number }) =>
    $fetch('/api/beswan/checkin', {
      method: 'POST',
      body: coords ? { ...payloadBase, ...coords } : payloadBase,
    })

  try {
    let res
    try {
      res = await send()
    } catch (e: unknown) {
      const code = (e as { data?: { data?: { code?: string }; code?: string } })?.data?.data?.code
        ?? (e as { data?: { code?: string } })?.data?.code
      if (code !== 'LOCATION_REQUIRED') throw e

      locating.value = true
      try {
        const coords = await requestGeo()
        res = await send(coords)
      } finally {
        locating.value = false
      }
    }

    result.value = {
      title: res.event.title,
      clock: res.clock,
      points: res.points,
      tierLabel: res.tierLabel,
      lateMinutes: res.lateMinutes,
      distanceMeters: res.distanceMeters ?? null,
    }
    if (import.meta.client && 'vibrate' in navigator) navigator.vibrate?.(60)
    toast.success('Presensi berhasil tercatat.')
  } catch (e) {
    const pesan = errMessage(e, 'Presensi gagal. Coba lagi.')
    pin.value = ['', '', '', '', '', '']

    if (TERMINAL_STATUS.has(statusOf(e))) {
      /* Sudah tercatat hadir, atau presensinya belum/sudah ditutup. Memindai ulang
         tidak mengubah apa pun, jadi pemindai dihentikan dan alasannya ditahan di
         layar supaya terbaca, bukan lewat sebagai notifikasi sekilas. */
      blockedReason.value = pesan
      stopScanner()
    } else {
      toast.error(pesan)
      if (mode.value === 'qr') setTimeout(startScanner, 800)
    }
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
  /* Berpindah jalur berarti mengulang dari langkah jam, apa pun jalurnya. */
  stopScanner()
  jamDitetapkan.value = false
  jamDisentuh.value = false
  maxTime.value = currentWitaTime()
  await nextTick()
  if (m === 'pin') document.getElementById('arrived-at')?.focus()
})

async function tetapkanJam() {
  if (!arrivedAt.value) arrivedAt.value = currentWitaTime()
  jamDitetapkan.value = true
  await nextTick()
  if (mode.value === 'qr') startScanner()
  else pinRefs.value[0]?.focus()
}

/* Mengubah jam kembali mematikan kamera, supaya tidak ada pemindaian yang
   lolos memakai jam yang sedang dibatalkan. */
function ubahJam() {
  jamDitetapkan.value = false
  stopScanner()
}

/* Kamera menunggu langkah jam; tidak dinyalakan begitu halaman dibuka. */
onMounted(() => { maxTime.value = currentWitaTime() })
onBeforeUnmount(stopScanner)

function reset() {
  result.value = null
  blockedReason.value = null
  lastPayload = null
  pin.value = ['', '', '', '', '', '']
  jamDitetapkan.value = false
  jamDisentuh.value = false
  maxTime.value = currentWitaTime()
  stopScanner()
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
          class="h-24 w-24 object-contain pointer-events-none select-none"
        >

        <h2 class="mt-3 text-h1 font-bold text-text-primary">Presensi Tercatat</h2>
        <p class="mt-1 text-caption text-text-muted max-w-[30ch]">{{ result.title }}</p>

        <div class="mt-4 w-full ds-card p-4">
          <p class="text-caption font-medium text-text-muted">Poin diperoleh</p>
          <p class="mt-0.5 text-[26px] font-extrabold leading-tight text-emerald-deep tabular-nums">
            +{{ fmtPoints(result.points) }}
          </p>

          <div class="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4">
            <div>
              <p class="text-caption text-text-muted">Jam masuk</p>
              <p class="text-h2 font-semibold text-text-primary">{{ result.clock }} WITA</p>
            </div>
            <div>
              <p class="text-caption text-text-muted">Status waktu</p>
              <p
                class="text-h2 font-semibold"
                :style="{ color: result.lateMinutes <= 30 ? '#111111' : '#B45309' }"
              >
                {{ result.lateMinutes <= 30 ? 'Tepat Waktu' : result.tierLabel }}
              </p>
            </div>
          </div>

          <p v-if="result.distanceMeters !== null" class="mt-3 flex items-center justify-center gap-1 text-caption text-text-muted">
            <MapPin :size="14" :stroke-width="2" /> Terverifikasi dalam radius ({{ result.distanceMeters }} m dari titik kegiatan)
          </p>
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
      <!--
        Jam masuk: LANGKAH 1 pada kedua jalur. Papan PIN terkunci dan kamera
        belum dinyalakan sampai jamnya ditetapkan di sini.
      -->
      <div class="ds-card mb-3 px-4 py-3.5">
        <div class="flex items-center justify-between gap-3">
          <label for="arrived-at" class="flex min-w-0 items-center gap-1.5 text-body font-semibold text-text-primary">
            <span
              class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-deep text-[11px] font-bold text-white"
              aria-hidden="true"
            >1</span>
            Jam Masuk (WITA)
          </label>
          <input
            id="arrived-at"
            v-model="arrivedAt"
            type="time"
            :max="maxTime"
            class="ds-input w-auto min-w-[112px] max-w-[160px] shrink-0 px-3 text-center font-semibold tabular-nums"
            @input="jamDisentuh = true"
          >
        </div>

        <!--
          Keterangan melebar penuh, tidak lagi terjepit di samping kolom jam,
          dan hilang begitu jamnya ditetapkan: baris "Tercatat tiba ... ubah"
          di bawah sudah menyampaikan hal yang sama tanpa mengulang jamnya
          untuk ketiga kali dalam satu kartu.
        -->
        <p v-if="!jamDitetapkan" class="mt-2 text-[11px] leading-snug text-text-muted">
          Isi jam kamu benar-benar tiba, bukan jam sekarang. Maksimal {{ maxTime }} WITA.
        </p>

        <button
          v-if="!jamDitetapkan"
          type="button"
          class="ds-btn-dark ds-tap mt-3 w-full"
          :disabled="!arrivedAt"
          @click="tetapkanJam"
        >
          <Check :size="17" :stroke-width="2.4" />
          {{ jamDisentuh
            ? `Tetapkan ${arrivedAt} WITA, lanjut`
            : `Benar, saya tiba ${arrivedAt} WITA` }}
        </button>

        <button
          v-else
          type="button"
          class="ds-tap mt-2.5 flex w-full items-center justify-center gap-1.5 text-[11px] font-semibold text-text-muted"
          @click="ubahJam"
        >
          <Clock :size="12" :stroke-width="2.2" /> Tercatat tiba {{ arrivedAt }} WITA · ubah
        </button>
      </div>

      <!-- Pemindai QR -->
      <div v-show="mode === 'qr'" class="flex flex-1 flex-col">
        <div class="mb-2 flex items-center gap-1.5 px-0.5">
          <span
            class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
            :class="jamDitetapkan ? 'bg-emerald-deep text-white' : 'bg-hairline text-text-muted'"
            aria-hidden="true"
          >2</span>
          <span class="text-body font-semibold" :class="jamDitetapkan ? 'text-text-primary' : 'text-text-muted'">
            Pindai QR panitia
          </span>
        </div>

        <!--
          Jendela mengisi sisa ruang layar alih-alih memakai rasio tetap. Rasio
          tetap menyisakan lubang kosong di bawahnya pada layar tinggi, dan
          ukurannya ikut melompat setiap kali keadaannya berganti.
        -->
        <div
          class="relative mx-auto w-full min-h-[220px] flex-1 overflow-hidden"
          :class="kameraMenunggu ? 'border-2 border-dashed border-hairline bg-surface' : 'bg-ink'"
          style="border-radius: 28px"
        >
          <video ref="videoEl" class="h-full w-full object-cover" playsinline muted />

          <!--
            Sebelum jam ditetapkan, kamera memang belum dinyalakan. Pelindung
            ini menerangkan mengapa jendelanya gelap, supaya tidak disangka
            kamera yang rusak atau izin yang belum diberikan.
          -->
          <div
            v-if="kameraMenunggu"
            class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 px-10 text-center"
          >
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-canvas" aria-hidden="true">
              <Clock :size="18" :stroke-width="2" class="text-text-muted" />
            </span>
            <p class="max-w-[19ch] text-[11px] leading-snug text-text-muted">
              Kamera menyala setelah jam masuk ditetapkan.
            </p>
          </div>

          <!--
            Bingkai bidik. Saat menunggu ia tetap tampil dalam warna redup
            supaya jendelanya terbaca sebagai tempat QR akan dibidik, bukan
            bidang kosong; begitu kamera hidup ia menjadi hijau emerald.
          -->
          <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div class="relative" style="width:62%;aspect-ratio:1/1">
              <span
                v-for="sudut in SUDUT_BIDIK"
                :key="sudut.kelas"
                class="absolute h-8 w-8"
                :class="[sudut.kelas, kameraMenunggu ? 'border-hairline' : 'border-emerald']"
              />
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

          <!-- Penolakan yang menetap: memindai ulang tidak akan mengubahnya -->
          <div
            v-if="blockedReason"
            class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink px-8 text-center"
          >
            <Info :size="34" :stroke-width="1.8" class="text-white/70" aria-hidden="true" />
            <p class="text-body text-[#D4D4D8]">{{ blockedReason }}</p>
            <div class="flex flex-wrap items-center justify-center gap-2">
              <NuxtLink to="/" class="ds-btn-primary ds-tap">Kembali ke Beranda</NuxtLink>
              <button type="button" class="ds-btn-ghost ds-tap" @click="reset">Pindai lagi</button>
            </div>
          </div>

          <!-- Lampu kilat -->
          <button
            v-if="hasFlash && !cameraError && !blockedReason && jamDitetapkan"
            type="button"
            class="ds-tap absolute bottom-4 right-4 ds-icon-pill bg-black/45 text-white backdrop-blur"
            :aria-label="flashOn ? 'Matikan lampu' : 'Nyalakan lampu'"
            @click="toggleFlash"
          >
            <component :is="flashOn ? ZapOff : Zap" :size="18" :stroke-width="2.2" />
          </button>
        </div>

        <p v-if="!blockedReason && !cameraError && jamDitetapkan" class="mt-3 text-center text-caption text-text-muted">
          Arahkan kamera ke QR Code di layar panitia.<br>
          Kode berganti otomatis setiap 20 detik.
        </p>

        <div class="pt-5">
          <button type="button" class="ds-btn-dark ds-tap w-full" @click="mode = 'pin'">
            <KeyRound :size="18" :stroke-width="2.2" /> Gunakan PIN 6 Digit
          </button>
        </div>
      </div>

      <!-- Input PIN -->
      <div v-show="mode === 'pin'" class="flex flex-1 flex-col">
        <div
          v-if="blockedReason"
          class="mb-3 flex items-start gap-2.5 rounded-[18px] bg-amber-tint px-4 py-3"
        >
          <Info :size="15" :stroke-width="2.2" class="mt-0.5 shrink-0 text-amber-ink" aria-hidden="true" />
          <p class="text-caption text-amber-ink">{{ blockedReason }}</p>
        </div>

        <!--
          Label langkah dan kartunya dipusatkan bersama pada sisa ruang. Jalur
          PIN isinya jauh lebih pendek daripada jalur QR, dan tanpa ini ia
          menggantung di atas dengan lubang kosong sampai ke dasar layar.
        -->
        <div class="flex flex-1 flex-col justify-center">
          <div class="mb-2 flex items-center gap-1.5 px-0.5">
            <span
              class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
              :class="jamDitetapkan ? 'bg-emerald-deep text-white' : 'bg-hairline text-text-muted'"
              aria-hidden="true"
            >2</span>
            <span class="text-body font-semibold" :class="jamDitetapkan ? 'text-text-primary' : 'text-text-muted'">
              Masukkan PIN sesi
            </span>
          </div>
        <div class="ds-card p-4 text-center" :class="jamDitetapkan ? '' : 'opacity-55'">
          <h2 class="text-h2 font-bold text-text-primary">PIN Sesi Kegiatan</h2>
          <p class="mt-0.5 text-caption text-text-muted">
            <template v-if="jamDitetapkan">Masukkan 6 digit PIN yang dibacakan panitia.</template>
            <template v-else>Tetapkan jam masuk di atas dulu, baru PIN terbuka.</template>
          </p>

          <div class="mt-4 flex justify-between gap-2">
            <input
              v-for="(_, i) in 6"
              :key="i"
              :ref="(el) => { if (el) pinRefs[i] = el as HTMLInputElement }"
              :value="pin[i]"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              :disabled="!jamDitetapkan"
              class="ds-input h-12 flex-1 px-0 text-center text-h2 font-bold tabular-nums disabled:cursor-not-allowed disabled:bg-canvas"
              :aria-label="`Digit ke-${i + 1}`"
              @input="onPinInput(i, $event)"
              @keydown="onPinKey(i, $event)"
            >
          </div>

          <button
            type="button"
            class="ds-btn-primary ds-tap mt-5 w-full"
            :disabled="!jamDitetapkan || pinValue.length !== 6 || submitting"
            @click="submitPin"
          >
            {{ locating ? 'Memeriksa lokasi…' : submitting ? 'Mengirim…' : 'Kirim Presensi' }}
          </button>
        </div>
        </div>

        <div class="pt-5">
          <button type="button" class="ds-btn-ghost ds-tap w-full" @click="mode = 'qr'">
            <QrCode :size="18" :stroke-width="2.2" /> Kembali ke Pemindai QR
          </button>
        </div>
      </div>
    </template>

  </UiScreen>
</template>
