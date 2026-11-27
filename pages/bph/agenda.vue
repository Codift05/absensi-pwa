<script setup lang="ts">
import {
  CalendarPlus, Plus, MonitorPlay, Play, Square, Search, Loader2, CalendarDays, Users,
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
] as const

const FILTERS = [
  { value: '', label: 'Semua' },
  { value: 'OPEN', label: 'Dibuka' },
  { value: 'UPCOMING', label: 'Akan datang' },
  { value: 'CLOSED', label: 'Ditutup' },
]

const STATUS_UI = {
  UPCOMING: { bg: '#F3F4F6', fg: '#4B5563', label: 'Akan datang' },
  OPEN: { bg: '#D1FAE5', fg: '#047857', label: 'Presensi dibuka' },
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
  lazy: false,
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
  authMode: 'QR' as 'QR' | 'PIN',
  openNow: false,
})

const spec = computed(() => CATEGORIES.find(c => c.code === form.category)!)

async function createEvent() {
  if (submitting.value) return
  submitting.value = true
  try {
    await $fetch('/api/bph/events', { method: 'POST', body: { ...form } })
    toast.success('Agenda berhasil dibuat.')
    sheetOpen.value = false
    form.title = ''
    form.description = ''
    form.location = ''
    await refresh()
  } catch (e) {
    toast.error(errMessage(e, 'Agenda gagal dibuat.'))
  } finally {
    submitting.value = false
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
          class="ds-tap ds-icon-btn bg-emerald-deep text-white"
          aria-label="Buat agenda baru"
          @click="sheetOpen = true"
        >
          <Plus :size="20" :stroke-width="2.4" />
        </button>
      </template>
    </UiScreenHeader>

    <!-- Pencarian -->
    <div class="relative mb-3">
      <Search :size="17" :stroke-width="2" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
      <input v-model="search" type="search" placeholder="Cari nama agenda atau lokasi…" class="ds-input pl-11">
    </div>

    <UiSegmentedFilter v-model="status" :options="FILTERS" class="mb-4" />

    <div v-if="data?.items?.length" class="space-y-2.5">
      <article v-for="ev in data.items" :key="ev.id" class="ds-card p-4" style="border-radius:18px">
        <div class="flex items-start gap-3">
          <span class="ds-icon-pill bg-canvas text-text-muted" aria-hidden="true">
            <CalendarDays :size="18" :stroke-width="2" />
          </span>

          <div class="min-w-0 flex-1">
            <h3 class="text-h2 font-semibold text-text-primary">{{ ev.title }}</h3>
            <p class="text-caption text-text-muted">
              {{ ev.dateLabel }} · {{ ev.startTime }}<template v-if="ev.endTime">–{{ ev.endTime }}</template> WITA
              <template v-if="ev.location"> · {{ ev.location }}</template>
            </p>

            <div class="mt-2 flex flex-wrap gap-1.5">
              <span class="ds-badge" :style="{ backgroundColor: STATUS_UI[ev.status].bg, color: STATUS_UI[ev.status].fg }">
                {{ STATUS_UI[ev.status].label }}
              </span>
              <span class="ds-badge bg-canvas text-text-muted">{{ ev.categoryLabel }}</span>
              <span class="ds-badge bg-tint text-emerald-deep">+{{ ev.basePoints }} / {{ ev.alfaPenalty }}</span>
            </div>

            <p v-if="ev.status !== 'UPCOMING'" class="mt-2 flex items-center gap-1.5 text-caption text-text-muted">
              <Users :size="13" :stroke-width="2.2" />
              {{ ev.hadir }} hadir · {{ ev.izin }} izin · {{ ev.alfa }} alfa
            </p>
          </div>
        </div>

        <div class="mt-3 flex gap-2 border-t border-hairline pt-3">
          <NuxtLink
            v-if="ev.status === 'OPEN'"
            :to="`/bph/proyektor/${ev.id}`"
            class="ds-btn-primary ds-tap flex-1"
            style="min-height:44px;padding:11px 16px"
          >
            <MonitorPlay :size="16" :stroke-width="2.2" /> Layar Proyektor
          </NuxtLink>

          <button
            v-if="ev.status === 'UPCOMING'"
            type="button"
            class="ds-btn-primary ds-tap flex-1"
            style="min-height:44px;padding:11px 16px"
            :disabled="busyId === ev.id"
            @click="setStatus(ev.id, 'OPEN')"
          >
            <Play :size="16" :stroke-width="2.2" /> Buka Presensi
          </button>

          <button
            v-if="ev.status === 'OPEN'"
            type="button"
            class="ds-btn-ghost ds-tap"
            style="min-height:44px"
            :disabled="busyId === ev.id"
            @click="setStatus(ev.id, 'CLOSE')"
          >
            <Loader2 v-if="busyId === ev.id" :size="16" class="animate-spin" />
            <Square v-else :size="15" :stroke-width="2.4" />
            Tutup
          </button>

          <button
            v-if="ev.status === 'CLOSED'"
            type="button"
            class="ds-btn-ghost ds-tap flex-1"
            style="min-height:44px"
            :disabled="busyId === ev.id"
            @click="setStatus(ev.id, 'OPEN')"
          >
            <Play :size="15" :stroke-width="2.4" /> Buka Kembali
          </button>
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

    <!-- Formulir agenda -->
    <UiBottomSheet :open="sheetOpen" title="Buat Agenda Baru" @close="sheetOpen = false">
      <form class="space-y-4" @submit.prevent="createEvent">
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
              :class="form.category === c.code ? 'bg-tint' : 'bg-canvas'"
              @click="form.category = c.code"
            >
              <span class="block text-caption font-semibold text-text-primary">{{ c.short }}</span>
              <span class="mt-0.5 block text-caption text-text-muted">+{{ c.base }} · alfa {{ c.alfa }}</span>
            </button>
          </div>
          <p class="mt-1.5 text-caption text-text-muted">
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

        <label class="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
          <span class="min-w-0">
            <span class="block text-caption font-semibold text-text-primary">Langsung buka presensi</span>
            <span class="block text-caption text-text-muted">Beswan dapat memindai QR segera setelah dibuat</span>
          </span>
          <input v-model="form.openNow" type="checkbox" class="h-5 w-5 accent-[#10B981]">
        </label>

        <button type="submit" class="ds-btn-dark ds-tap w-full" :disabled="submitting">
          <CalendarPlus :size="18" :stroke-width="2.2" />
          {{ submitting ? 'Menyimpan…' : 'Simpan Agenda' }}
        </button>
      </form>
    </UiBottomSheet>

  </UiScreen>
</template>
