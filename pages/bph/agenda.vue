<script setup lang="ts">
import {
  CalendarPlus, Plus, MonitorPlay, Play, Square, Search, Loader2,
  Pencil, Trash2, AlertTriangle, MapPin, LocateFixed,
} from 'lucide-vue-next'
import { errMessage } from '~/utils/format'

useHead({ title: 'Manajemen Agenda · BPH PSKSE UNSRAT' })

const toast = useToast()

const CATEGORIES = [
  { code: 'YAYASAN_CAMP', short: 'Yayasan Camp', base: 25, alfa: -15 },
  { code: 'YAYASAN_REG', short: 'Yayasan Reguler', base: 20, alfa: -15 },
  { code: 'PAGUYUBAN_OFF', short: 'Paguyuban Offline', base: 15, alfa: -10 },
  { code: 'PAGUYUBAN_ON', short: 'Paguyuban Online', base: 10, alfa: -10 },
  { code: 'RAPAT_OFF', short: 'Rapat Offline', base: 10, alfa: -10 },
  { code: 'RAPAT_ON', short: 'Rapat Online', base: 5, alfa: -10 },
  { code: 'YAYASAN_OPSIONAL', short: 'Yayasan Opsional (Sukarela)', base: 15, alfa: 0 },
] as const

const FILTERS = [
  { value: '', label: 'Semua' },
  { value: 'OPEN', label: 'Dibuka' },
  { value: 'UPCOMING', label: 'Akan datang' },
  { value: 'CLOSED', label: 'Ditutup' },
]

const STATUS_UI = {
  UPCOMING: { bg: '#F3F4F6', fg: '#4B5563', label: 'Akan datang' },
  OPEN: { bg: '#A3F752', fg: '#111111', label: 'Presensi dibuka' },
  CLOSED: { bg: '#E5E7EB', fg: '#4B5563', label: 'Ditutup' },
} as const

const status = ref('')
const search = ref('')
const debounced = ref('')
const page = ref(1)
const sheetOpen = ref(false)
const submitting = ref(false)
const busyId = ref<string | null>(null)

/* Debounced search 300 ms (PRD Bagian 3 poin 3) */
let timer: ReturnType<typeof setTimeout> | undefined
watch(search, (v) => {
  clearTimeout(timer)
  timer = setTimeout(() => { debounced.value = v; page.value = 1 }, 300)
})
watch(status, () => { page.value = 1 })

const { data, refresh, pending } = await useFetch('/api/bph/events', {
  query: { page, q: debounced, status },
  lazy: true,
  getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
})
onMounted(() => {
  if (data.value) refresh()
})

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Makassar' })

const form = reactive({
  title: '',
  description: '',
  category: 'RAPAT_OFF' as (typeof CATEGORIES)[number]['code'],
  eventDate: today,
  startTime: '19:00',
  endTime: '',
  location: '',
  requireLocation: false,
  latitude: null as number | null,
  longitude: null as number | null,
  radiusMeters: 500,
  authMode: 'QR' as 'QR' | 'PIN',
  openNow: false,
})

const coordsInput = ref('')
const gettingGeo = ref(false)
const isOnline = computed(() => form.category === 'PAGUYUBAN_ON' || form.category === 'RAPAT_ON')

watch(isOnline, (online) => {
  if (online) {
    form.requireLocation = false
  }
})

function parseCoordsClient(raw: string): { lat: number; lng: number } | null {
  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/,
  ]
  for (const re of patterns) {
    const m = re.exec(raw.trim())
    if (m) {
      const lat = Number.parseFloat(m[1]!)
      const lng = Number.parseFloat(m[2]!)
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng }
      }
    }
  }
  return null
}

function applyCoordsInput() {
  const parsed = parseCoordsClient(coordsInput.value)
  if (!parsed) {
    toast.error('Koordinat tidak dikenali. Contoh: 1.4561, 124.8266 atau tempel link Google Maps.')
    return
  }
  form.latitude = Number(parsed.lat.toFixed(6))
  form.longitude = Number(parsed.lng.toFixed(6))
  toast.success('Titik koordinat lokasi diterapkan.')
}

function pickCurrentLocation() {
  if (!import.meta.client || !('geolocation' in navigator)) {
    toast.error('Browser tidak mendukung GPS. Tempel koordinat dari Google Maps.')
    return
  }
  gettingGeo.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      form.latitude = Number(pos.coords.latitude.toFixed(6))
      form.longitude = Number(pos.coords.longitude.toFixed(6))
      coordsInput.value = `${form.latitude}, ${form.longitude}`
      gettingGeo.value = false
      toast.success('Lokasi GPS saat ini berhasil diambil.')
    },
    () => {
      gettingGeo.value = false
      toast.error('Gagal membaca GPS. Pastikan izin lokasi aktif atau tempel koordinat manual.')
    },
    { enableHighAccuracy: true, timeout: 12000 },
  )
}

const spec = computed(() => CATEGORIES.find(c => c.code === form.category)!)

/* ------------------------------------------------- Buat & ubah agenda */

type Agenda = NonNullable<typeof data.value>['items'][number]

const editing = ref<Agenda | null>(null)
const isEdit = computed(() => editing.value !== null)

function resetForm() {
  form.title = ''
  form.description = ''
  form.category = 'RAPAT_OFF'
  form.eventDate = today
  form.startTime = '19:00'
  form.endTime = ''
  form.location = ''
  form.requireLocation = false
  form.latitude = null
  form.longitude = null
  form.radiusMeters = 500
  coordsInput.value = ''
  form.authMode = 'QR'
  form.openNow = false
}

function openCreate() {
  editing.value = null
  resetForm()
  sheetOpen.value = true
}

function openEdit(ev: Agenda) {
  editing.value = ev
  form.title = ev.title
  form.description = ev.description ?? ''
  form.category = ev.category as typeof form.category
  form.eventDate = ev.eventDate
  form.startTime = ev.startTime
  form.endTime = ev.endTime ?? ''
  form.location = ev.location ?? ''
  form.requireLocation = Boolean(ev.requireLocation)
  form.latitude = ev.latitude ?? null
  form.longitude = ev.longitude ?? null
  form.radiusMeters = ev.radiusMeters ?? 500
  coordsInput.value = ev.latitude != null && ev.longitude != null ? `${ev.latitude}, ${ev.longitude}` : ''
  form.authMode = ev.authMode as 'QR' | 'PIN'
  form.openNow = false
  sheetOpen.value = true
}

/** Peringatan yang muncul di formulir saat perubahan akan memicu hitung ulang. */
const dampakUbah = computed(() => {
  const ev = editing.value
  if (!ev) return null
  const tercatat = ev.hadir + ev.izin + ev.alfa
  if (tercatat === 0) return null

  const ubahWaktu = ev.eventDate !== form.eventDate || ev.startTime !== form.startTime
  const ubahKategori = ev.category !== form.category
  if (!ubahWaktu && !ubahKategori) return null

  const sebab: string[] = []
  if (ubahWaktu) sebab.push('jam mulai')
  if (ubahKategori) sebab.push('kategori')
  return `Mengubah ${sebab.join(' dan ')} membuat ${tercatat} catatan presensi dihitung ulang `
    + 'menurut Pasal 13. Poin beswan pada agenda ini akan berubah.'
})

async function saveEvent() {
  if (submitting.value) return
  submitting.value = true
  try {
    if (editing.value) {
      const res = await $fetch(`/api/bph/events/${editing.value.id}`, {
        method: 'PUT',
        body: { ...form },
      })
      toast.success(ringkasHasilUbah(res))
    } else {
      await $fetch('/api/bph/events', { method: 'POST', body: { ...form } })
      toast.success('Agenda dibuat. Beswan langsung melihatnya di Beranda.')
    }
    sheetOpen.value = false
    editing.value = null
    resetForm()
    await refresh()
  } catch (e) {
    toast.error(errMessage(e, isEdit.value ? 'Agenda gagal diubah.' : 'Agenda gagal dibuat.'))
  } finally {
    submitting.value = false
  }
}

function ringkasHasilUbah(res: {
  rowsRecalculated: number; alfaRemoved: number; alfaAdded: number
}): string {
  const bagian: string[] = []
  if (res.rowsRecalculated) bagian.push(`${res.rowsRecalculated} presensi dihitung ulang`)
  if (res.alfaRemoved) bagian.push(`${res.alfaRemoved} alfa dihapus`)
  if (res.alfaAdded) bagian.push(`${res.alfaAdded} alfa dicatat`)
  return bagian.length ? `Agenda diperbarui · ${bagian.join(', ')}.` : 'Agenda diperbarui.'
}

/* ------------------------------------------------------- Hapus agenda */

interface Dampak { hadir: number; izin: number; alfa: number; leaves: number; total: number }

const hapus = ref<{ id: string; title: string; dateLabel: string; dampak: Dampak } | null>(null)
const deleting = ref(false)

/** Ketukan pertama hanya menanyakan: server menolak dan mengirim rinciannya. */
async function askDelete(ev: Agenda) {
  if (busyId.value) return
  busyId.value = ev.id
  try {
    await $fetch(`/api/bph/events/${ev.id}`, { method: 'DELETE' })
    await refresh()
  } catch (e) {
    const d = (e as { data?: { data?: { needsConfirm?: boolean; event?: { id: string; title: string; dateLabel: string }; dampak?: Dampak } } })?.data?.data
    if (d?.needsConfirm && d.event && d.dampak) {
      hapus.value = { ...d.event, dampak: d.dampak }
    } else {
      toast.error(errMessage(e, 'Agenda gagal dihapus.'))
    }
  } finally {
    busyId.value = null
  }
}

async function confirmDelete() {
  if (!hapus.value || deleting.value) return
  deleting.value = true
  try {
    const res = await $fetch(`/api/bph/events/${hapus.value.id}?force=1`, { method: 'DELETE' })
    toast.success(res.dampak.total
      ? `"${res.deleted.title}" dihapus beserta ${res.dampak.total} catatan terkait.`
      : `"${res.deleted.title}" dihapus.`)
    hapus.value = null
    await refresh()
  } catch (e) {
    toast.error(errMessage(e, 'Agenda gagal dihapus.'))
  } finally {
    deleting.value = false
  }
}

async function setStatus(id: string, action: 'OPEN' | 'CLOSE') {
  if (busyId.value) return
  if (action === 'CLOSE' && !confirm(
    'Tutup presensi sekarang? Seluruh beswan yang belum hadir dan tanpa izin disetujui akan otomatis ditandai ALFA.',
  )) return

  busyId.value = id
  try {
    const res = await $fetch(`/api/bph/events/${id}`, { method: 'PATCH', body: { action } })
    toast.success(action === 'OPEN'
      ? 'Presensi dibuka.'
      : `Presensi ditutup · ${res.markedIzin} izin, ${res.markedAlfa} alfa tercatat.`)
    await refresh()
  } catch (e) {
    toast.error(errMessage(e))
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <UiScreen>
    <UiScreenHeader title="Manajemen Agenda" subtitle="Jadwal kegiatan & kontrol presensi" back="/bph">
      <template #action>
        <button
          type="button"
          class="ds-tap ds-icon-btn bg-[#A3F752] text-[#111111]"
          style="width:40px;height:40px"
          aria-label="Buat agenda baru"
          @click="openCreate"
        >
          <Plus :size="18" :stroke-width="2.4" />
        </button>
      </template>
    </UiScreenHeader>

    <!-- Pencarian ringkas -->
    <div class="relative mb-2.5">
      <Search :size="16" :stroke-width="2" class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
      <input
        v-model="search"
        type="search"
        placeholder="Cari agenda atau lokasi…"
        class="w-full rounded-full bg-surface py-2.5 pl-10 pr-4 text-[16px] leading-[22px] text-text-primary placeholder:text-text-muted outline-none"
      >
    </div>

    <UiSegmentedFilter v-model="status" :options="FILTERS" class="mb-3.5" />

    <div v-if="data?.items?.length" class="ds-card divide-y divide-hairline overflow-hidden" style="border-radius:20px">
      <article v-for="ev in data.items" :key="ev.id" class="px-3.5 py-3">
        <div class="flex items-start gap-3">
          <!-- Tanggal ringkas di kiri -->
          <div class="flex w-9 shrink-0 flex-col items-center justify-center border-r border-hairline pr-2.5 pt-0.5 text-center leading-none" aria-hidden="true">
            <span class="text-body font-bold text-ink tabular-nums">{{ ev.dateLabel.split(' ')[0] }}</span>
            <span class="mt-0.5 text-[10px] font-semibold uppercase text-text-muted">{{ ev.dateLabel.split(' ')[1] }}</span>
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex items-start justify-between gap-2">
              <h3 class="text-body font-semibold text-text-primary leading-snug">{{ ev.title }}</h3>
              <span
                class="shrink-0 pt-0.5 text-[11px] font-semibold"
                :style="{ color: STATUS_UI[ev.status].fg }"
              >{{ STATUS_UI[ev.status].label }}</span>
            </div>

            <p class="mt-0.5 text-caption text-text-muted truncate">
              {{ ev.startTime }} WITA<template v-if="ev.location"> · {{ ev.location }}</template>
              <template v-if="ev.requireLocation"> · GPS {{ ev.radiusMeters }}m</template>
            </p>

            <!-- Baris ringkas: kategori/rekap + aksi kompak tanpa tombol raksasa -->
            <!-- Membungkus bila perlu: baris yang presensinya dibuka membawa
                 dua tombol tambahan, dan tanpa ini keterangan kategorinya
                 terpotong sampai tinggal sepenggal kata. -->
            <div class="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
              <span class="min-w-[9rem] flex-1 text-[11px] text-text-muted truncate">
                {{ ev.categoryLabel }} · +{{ ev.basePoints }} pt
                <template v-if="ev.status !== 'UPCOMING'">
                  · {{ ev.hadir }}H {{ ev.izin }}I {{ ev.alfa }}A
                </template>
              </span>

              <div class="ml-auto flex shrink-0 items-center gap-1.5">
                <NuxtLink
                  v-if="ev.status === 'OPEN'"
                  :to="`/bph/proyektor/${ev.id}`"
                  class="ds-tap inline-flex h-8 items-center gap-1 rounded-full bg-ink px-3 text-[11px] font-semibold text-white"
                >
                  <MonitorPlay :size="13" :stroke-width="2.2" /> Proyektor
                </NuxtLink>

                <button
                  v-if="ev.status === 'OPEN'"
                  type="button"
                  class="ds-tap inline-flex h-8 items-center gap-1 rounded-full bg-canvas px-2.5 text-[11px] font-semibold text-coral-ink"
                  :disabled="busyId === ev.id"
                  @click="setStatus(ev.id, 'CLOSE')"
                >
                  <Loader2 v-if="busyId === ev.id" :size="12" class="animate-spin" />
                  <Square v-else :size="11" :stroke-width="2.4" />
                  Tutup
                </button>

                <button
                  v-if="ev.status === 'UPCOMING'"
                  type="button"
                  class="ds-tap inline-flex h-8 items-center gap-1 rounded-full bg-[#A3F752] px-3 text-[11px] font-semibold text-[#111111]"
                  :disabled="busyId === ev.id"
                  @click="setStatus(ev.id, 'OPEN')"
                >
                  <Play :size="11" :stroke-width="2.4" /> Buka
                </button>

                <button
                  v-if="ev.status === 'CLOSED'"
                  type="button"
                  class="ds-tap inline-flex h-8 items-center gap-1 px-1.5 text-[11px] font-semibold text-text-muted hover:text-ink"
                  :disabled="busyId === ev.id"
                  @click="setStatus(ev.id, 'OPEN')"
                >
                  <Play :size="11" :stroke-width="2.2" /> Buka lagi
                </button>

                <span class="mx-0.5 h-4 w-px bg-hairline" aria-hidden="true" />

                <button
                  type="button"
                  class="ds-tap flex h-9 w-9 items-center justify-center rounded-full text-text-muted hover:bg-canvas hover:text-ink"
                  :aria-label="`Ubah agenda ${ev.title}`"
                  @click="openEdit(ev)"
                >
                  <Pencil :size="14" :stroke-width="2.2" />
                </button>

                <button
                  type="button"
                  class="ds-tap flex h-9 w-9 items-center justify-center rounded-full text-text-muted hover:bg-coral-tint hover:text-coral-ink"
                  :aria-label="`Hapus agenda ${ev.title}`"
                  :disabled="busyId === ev.id"
                  @click="askDelete(ev)"
                >
                  <Loader2 v-if="busyId === ev.id" :size="14" class="animate-spin" />
                  <Trash2 v-else :size="14" :stroke-width="2.2" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>

    <UiEmptyState
      v-else-if="!pending"
      :icon="CalendarPlus"
      title="Belum ada agenda"
      description="Buat jadwal kegiatan agar beswan dapat melakukan presensi."
    />

    <div v-if="data && data.totalPages > 1" class="mt-4 flex items-center justify-between gap-3">
      <button
        type="button" class="ds-btn-ghost ds-tap" :disabled="page <= 1"
        @click="page = Math.max(1, page - 1)"
      >Sebelumnya</button>
      <span class="text-caption text-text-muted">Halaman {{ data.page }} / {{ data.totalPages }}</span>
      <button
        type="button" class="ds-btn-ghost ds-tap" :disabled="!data.hasMore"
        @click="page = page + 1"
      >Berikutnya</button>
    </div>

    <!-- Formulir agenda: dipakai untuk membuat maupun mengubah -->
    <UiBottomSheet
      :open="sheetOpen"
      :title="isEdit ? 'Ubah Agenda' : 'Buat Agenda Baru'"
      @close="sheetOpen = false; editing = null"
    >
      <form class="space-y-4" @submit.prevent="saveEvent">
        <div>
          <label for="t" class="mb-1.5 block text-caption font-semibold text-text-primary">Nama Agenda</label>
          <input id="t" v-model="form.title" required placeholder="Rapat Rutin Kepanitiaan" class="ds-input">
        </div>

        <div>
          <span class="mb-1.5 block text-caption font-semibold text-text-primary">Kategori Kegiatan</span>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="c in CATEGORIES"
              :key="c.code"
              type="button"
              class="ds-tap rounded-2xl px-3 py-2.5 text-left"
              :class="[
                form.category === c.code ? 'bg-tint' : 'bg-canvas',
                c.alfa === 0 ? 'col-span-2' : '',
              ]"
              @click="form.category = c.code"
            >
              <span class="block text-caption font-semibold text-text-primary">{{ c.short }}</span>
              <span class="mt-0.5 block text-caption text-text-muted">
                {{ c.alfa === 0 ? `+${c.base} · opsional (tanpa alfa/minus)` : `+${c.base} · alfa ${c.alfa}` }}
              </span>
            </button>
          </div>
          <p v-if="spec.alfa === 0" class="mt-1.5 text-caption text-text-muted">
            Kegiatan sukarela: peserta yang hadir mendapat <strong>+{{ spec.base }} poin</strong>, yang tidak ikut tidak mendapat poin maupun penalti alfa.
          </p>
          <p v-else class="mt-1.5 text-caption text-text-muted">
            Poin dasar <strong>+{{ spec.base }}</strong> dan penalti alfa <strong>{{ spec.alfa }}</strong>
            ditetapkan otomatis sesuai Pasal 13.
          </p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="d" class="mb-1.5 block text-caption font-semibold text-text-primary">Tanggal</label>
            <input id="d" v-model="form.eventDate" type="date" required class="ds-input">
          </div>
          <div>
            <label for="s" class="mb-1.5 block text-caption font-semibold text-text-primary">Jam Mulai</label>
            <input id="s" v-model="form.startTime" type="time" required class="ds-input">
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="e" class="mb-1.5 block text-caption font-semibold text-text-primary">Jam Selesai</label>
            <input id="e" v-model="form.endTime" type="time" class="ds-input">
          </div>
          <div>
            <label for="l" class="mb-1.5 block text-caption font-semibold text-text-primary">Lokasi</label>
            <input id="l" v-model="form.location" placeholder="Aula / Zoom" class="ds-input">
          </div>
        </div>

        <!-- Batas jarak GPS opsional (otomatis nonaktif untuk kegiatan online) -->
        <div v-if="!isOnline" class="space-y-3 rounded-2xl bg-canvas px-4 py-3">
          <label class="flex items-center justify-between gap-3">
            <span class="min-w-0">
              <span class="flex items-center gap-1.5 text-caption font-semibold text-text-primary">
                <MapPin :size="14" :stroke-width="2.2" class="text-emerald-deep" />
                Aktifkan batas jarak GPS (opsional)
              </span>
              <span class="block text-[11px] text-text-muted">
                Jika aktif, beswan hanya bisa presensi dalam radius lokasi kegiatan.
              </span>
            </span>
            <input v-model="form.requireLocation" type="checkbox" class="h-5 w-5 accent-[#A3F752]">
          </label>

          <template v-if="form.requireLocation">
            <button
              type="button"
              class="ds-btn-ghost ds-tap w-full justify-center bg-surface text-caption"
              :disabled="gettingGeo"
              @click="pickCurrentLocation"
            >
              <Loader2 v-if="gettingGeo" :size="15" class="animate-spin" />
              <LocateFixed v-else :size="15" :stroke-width="2.2" />
              {{ gettingGeo ? 'Mengambil lokasi GPS…' : 'Ambil Lokasi Sekarang (GPS)' }}
            </button>

            <div class="flex gap-2">
              <input
                v-model="coordsInput"
                type="text"
                placeholder="Atau tempel koordinat / link Google Maps"
                class="ds-input flex-1 bg-surface text-caption"
              >
              <button
                type="button"
                class="ds-tap shrink-0 rounded-2xl bg-ink px-3.5 text-caption font-semibold text-white"
                @click="applyCoordsInput"
              >
                Pakai
              </button>
            </div>

            <p v-if="form.latitude !== null && form.longitude !== null" class="text-[11px] font-medium text-emerald-deep">
              Titik aktif: {{ form.latitude }}, {{ form.longitude }}
            </p>

            <div>
              <label for="rad" class="mb-1 block text-caption font-semibold text-text-primary">
                Radius Maksimal (meter)
              </label>
              <div class="flex items-center gap-2">
                <input
                  id="rad"
                  v-model.number="form.radiusMeters"
                  type="number"
                  min="50"
                  max="5000"
                  step="50"
                  class="ds-input w-28 bg-surface text-center font-semibold tabular-nums"
                >
                <div class="flex flex-1 gap-1.5">
                  <button
                    v-for="preset in [250, 500, 1000]"
                    :key="preset"
                    type="button"
                    class="ds-tap flex-1 rounded-full py-2 text-[11px] font-semibold"
                    :class="form.radiusMeters === preset ? 'bg-ink text-white' : 'bg-surface text-text-muted'"
                    @click="form.radiusMeters = preset"
                  >
                    {{ preset }}m
                  </button>
                </div>
              </div>
            </div>
          </template>
        </div>
        <p v-else class="text-[11px] text-text-muted">
          Kegiatan online: batas jarak GPS otomatis dinonaktifkan.
        </p>

        <label v-if="!isEdit" class="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
          <span class="min-w-0">
            <span class="block text-caption font-semibold text-text-primary">Langsung buka presensi</span>
            <span class="block text-caption text-text-muted">Beswan dapat memindai QR segera setelah dibuat</span>
          </span>
          <input v-model="form.openNow" type="checkbox" class="h-5 w-5 accent-[#A3F752]">
        </label>

        <p v-else class="text-caption text-text-muted">
          Status presensi tidak diubah dari sini. Pakai tombol Buka atau Tutup pada daftar agenda.
        </p>

        <!-- Peringatan hanya muncul bila perubahannya memang mengubah angka -->
        <div v-if="dampakUbah" class="flex items-start gap-2.5 rounded-[18px] bg-amber-tint px-4 py-3">
          <AlertTriangle :size="15" :stroke-width="2.2" class="mt-0.5 shrink-0 text-amber-ink" aria-hidden="true" />
          <p class="text-[11px] text-amber-ink">{{ dampakUbah }}</p>
        </div>

        <button type="submit" class="ds-btn-dark ds-tap w-full" :disabled="submitting">
          <component :is="isEdit ? Pencil : CalendarPlus" :size="18" :stroke-width="2.2" />
          {{ submitting ? 'Menyimpan…' : isEdit ? 'Simpan Perubahan' : 'Simpan Agenda' }}
        </button>
      </form>
    </UiBottomSheet>

    <!-- Konfirmasi hapus: menyebut persis apa yang ikut hilang -->
    <UiBottomSheet :open="!!hapus" title="Hapus Agenda" @close="hapus = null">
      <div v-if="hapus" class="space-y-4">
        <div class="rounded-2xl bg-canvas px-4 py-3">
          <p class="text-caption font-semibold text-text-primary">{{ hapus.title }}</p>
          <p class="text-[11px] text-text-muted">{{ hapus.dateLabel }}</p>
        </div>

        <div v-if="hapus.dampak.total" class="flex items-start gap-2.5 rounded-[18px] bg-coral-tint px-4 py-3">
          <AlertTriangle :size="15" :stroke-width="2.2" class="mt-0.5 shrink-0 text-coral-ink" aria-hidden="true" />
          <div class="min-w-0">
            <p class="text-caption font-semibold text-coral-ink">Ikut terhapus permanen</p>
            <ul class="mt-1 space-y-0.5 text-[11px] text-coral-ink">
              <li v-if="hapus.dampak.hadir">{{ hapus.dampak.hadir }} catatan hadir beserta poinnya</li>
              <li v-if="hapus.dampak.izin">{{ hapus.dampak.izin }} presensi berstatus izin</li>
              <li v-if="hapus.dampak.alfa">{{ hapus.dampak.alfa }} alfa, ikut mengubah hitungan SP</li>
              <li v-if="hapus.dampak.leaves">{{ hapus.dampak.leaves }} pengajuan surat izin</li>
            </ul>
            <p class="mt-1.5 text-[11px] text-coral-ink">
              Poin dan persentase keaktifan beswan yang terlibat akan berubah. Tindakan ini
              tidak dapat dibatalkan.
            </p>
          </div>
        </div>

        <p v-else class="text-caption text-text-muted">
          Agenda ini belum punya satu pun catatan presensi maupun pengajuan izin,
          jadi tidak ada data beswan yang ikut hilang.
        </p>

        <div class="flex gap-2">
          <button type="button" class="ds-btn-ghost ds-tap flex-1" :disabled="deleting" @click="hapus = null">
            Batal
          </button>
          <button
            type="button"
            class="ds-tap flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-coral-ink px-4 py-3 text-body font-semibold text-white disabled:opacity-50"
            :disabled="deleting"
            @click="confirmDelete"
          >
            <Loader2 v-if="deleting" :size="17" class="animate-spin" />
            <Trash2 v-else :size="17" :stroke-width="2.2" />
            {{ deleting ? 'Menghapus…' : 'Hapus' }}
          </button>
        </div>
      </div>
    </UiBottomSheet>

  </UiScreen>
</template>
