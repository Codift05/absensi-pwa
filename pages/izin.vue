<script setup lang="ts">
import {
  Plus, Link2, CalendarDays, AlertTriangle, ArrowUpRight,
} from 'lucide-vue-next'
import { errMessage } from '~/utils/format'

useHead({ title: 'Pengajuan Izin · Portal Presensi PSKSE UNSRAT' })

const toast = useToast()
const { data, refresh, pending, error } = await useFetch('/api/beswan/leaves', {
  lazy: true,
  getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
})
onMounted(() => { if (data.value) refresh() })

const sheetOpen = ref(false)
const submitting = ref(false)

const form = reactive({
  eventId: '',
  leaveType: 'REGULER_H1' as 'REGULER_H1' | 'DARURAT_HARI_H',
  reason: '',
  letterUrl: '',
})

const selectable = computed(() => data.value?.selectableEvents ?? [])
const quota = computed(() => data.value?.quota)
const quotaFull = computed(() => (quota.value?.remaining ?? 0) <= 0)

const picked = computed(() => selectable.value.find(e => e.id === form.eventId))

watch(() => form.eventId, () => {
  if (picked.value) form.leaveType = picked.value.suggestedType as typeof form.leaveType
})

const STATUS_UI = {
  PENDING: { fg: '#B45309', label: 'Menunggu Verifikasi' },
  APPROVED: { fg: '#047857', label: 'Disetujui' },
  REJECTED: { fg: '#C2410C', label: 'Ditolak' },
} as const

const TYPE_LABEL = {
  REGULER_H1: 'Izin Reguler (H-1)',
  DARURAT_HARI_H: 'Izin Darurat (Hari-H)',
} as const

function openSheet() {
  if (quotaFull.value) {
    toast.error('Kuota izin 8 kali sudah habis. Pengajuan baru tidak dapat diproses.')
    return
  }
  form.eventId = selectable.value[0]?.id ?? ''
  form.reason = ''
  form.letterUrl = ''
  sheetOpen.value = true
}

async function submit() {
  if (submitting.value) return
  submitting.value = true
  try {
    await $fetch('/api/beswan/leaves', { method: 'POST', body: { ...form } })
    toast.success('Pengajuan izin terkirim. Menunggu verifikasi BPH.')
    sheetOpen.value = false
    await refresh()
  } catch (e) {
    toast.error(errMessage(e, 'Pengajuan izin gagal dikirim.'))
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <UiScreen>
    <UiScreenHeader title="Pengajuan Izin" subtitle="Kuota maksimal 8 kali per periode (Pasal 9)" back="/" />

    <UiErrorState
      v-if="error"
      :error="error"
      what="kuota dan riwayat izin"
      :retrying="pending"
      class="mb-4"
      @retry="refresh()"
    />

    <!-- Kartu Kuota Mesh Gradient (skala kompak mobile) -->
    <section
      v-if="quota"
      class="ds-rise mb-3.5 overflow-hidden p-4 text-white"
      style="border-radius: 24px; background: radial-gradient(circle at 12% 90%, #D97706 0%, transparent 48%), radial-gradient(circle at 88% 12%, #0EA5A4 0%, transparent 55%), linear-gradient(135deg, #065F46 0%, #047857 52%, #0F766E 100%)"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-caption font-medium text-white/80">Kuota Izin Terpakai</p>
          <p class="mt-1 flex items-baseline gap-1.5 tabular-nums">
            <span class="text-[26px] font-extrabold leading-none text-white">{{ quota.used }}</span>
            <span class="text-body font-semibold text-white/75">/ {{ quota.max }} kali</span>
          </p>
          <p class="mt-1 text-caption text-white/80">
            Sisa {{ quota.remaining }} kali izin pada periode ini
          </p>
        </div>

        <button
          type="button"
          class="ds-tap flex h-10 shrink-0 items-center gap-1 rounded-full bg-white px-3.5 text-caption font-semibold text-ink shadow-sm disabled:opacity-50"
          :disabled="quotaFull"
          @click="openSheet"
        >
          <Plus :size="15" :stroke-width="2.4" aria-hidden="true" /> Ajukan
        </button>
      </div>

      <!-- 8-slot indikator kuota -->
      <div class="mt-4 grid grid-cols-8 gap-1.5" aria-hidden="true">
        <span
          v-for="i in quota.max"
          :key="i"
          class="h-1.5 rounded-full transition-colors duration-200"
          :class="i <= quota.used ? 'bg-white' : 'bg-white/25'"
        />
      </div>
    </section>

    <p v-if="quotaFull" class="mb-4 flex items-start gap-2 rounded-[18px] bg-[#FFEDD5] px-4 py-3 text-caption text-[#C2410C]">
      <AlertTriangle :size="15" :stroke-width="2.2" class="mt-0.5 shrink-0" />
      Kuota izin maksimal 8 kali sudah terpakai seluruhnya. Ketidakhadiran berikutnya tercatat sebagai Alfa.
    </p>

    <!-- Daftar pengajuan (dikelompokkan dalam satu permukaan putih bersih) -->
    <h2 class="mb-2 text-body font-semibold text-text-primary">Riwayat Pengajuan</h2>

    <div v-if="data?.items?.length" class="ds-card divide-y divide-hairline overflow-hidden" style="border-radius:22px">
      <article v-for="it in data.items" :key="it.id" class="px-4 py-3.5">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <h3 class="text-body font-semibold text-text-primary leading-snug">{{ it.title }}</h3>
            <p class="mt-0.5 text-caption text-text-muted">
              {{ it.categoryLabel }} · {{ it.dateLabel }} · {{ it.startTime }} WITA
            </p>
          </div>
          <span
            class="shrink-0 pt-0.5 text-caption font-semibold"
            :style="{ color: STATUS_UI[it.approvalStatus].fg }"
          >{{ STATUS_UI[it.approvalStatus].label }}</span>
        </div>

        <p class="mt-1.5 text-caption font-medium text-text-muted">{{ TYPE_LABEL[it.leaveType] }}</p>
        <p class="mt-1 text-body text-text-primary">{{ it.reason }}</p>

        <a
          v-if="it.letterUrl"
          :href="it.letterUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-1.5 inline-flex min-h-[36px] items-center gap-1 text-caption font-semibold text-emerald-deep"
        >
          <Link2 :size="13" :stroke-width="2.2" /> Lihat surat izin <ArrowUpRight :size="12" :stroke-width="2.2" />
        </a>

        <p v-if="it.reviewNote" class="mt-1.5 border-l-2 border-hairline pl-3 text-caption text-text-muted">
          Catatan BPH: {{ it.reviewNote }}
        </p>
      </article>
    </div>

    <UiEmptyState
      v-else-if="!pending && !error"
      title="Belum ada pengajuan izin"
      description="Ajukan izin maksimal H-1 sebelum kegiatan dengan melampirkan surat pengurus inti."
    />

    <!-- Formulir bottom sheet -->
    <UiBottomSheet :open="sheetOpen" title="Formulir Pengajuan Izin" @close="sheetOpen = false">
      <form class="space-y-4" @submit.prevent="submit">
        <div>
          <label for="ev" class="mb-1.5 block text-caption font-semibold text-text-primary">
            Agenda Kegiatan
          </label>
          <select id="ev" v-model="form.eventId" required class="ds-input">
            <option value="" disabled>Pilih agenda</option>
            <option v-for="e in selectable" :key="e.id" :value="e.id">
              {{ e.dateLabel }} · {{ e.title }}
            </option>
          </select>
          <p v-if="!selectable.length" class="mt-1.5 text-caption text-text-muted">
            Tidak ada agenda mendatang yang bisa diajukan izin saat ini.
          </p>
        </div>

        <div>
          <span class="mb-1.5 block text-caption font-semibold text-text-primary">Jenis Izin</span>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="t in (['REGULER_H1', 'DARURAT_HARI_H'] as const)"
              :key="t"
              type="button"
              class="ds-tap rounded-2xl px-3 py-3 text-left"
              :class="form.leaveType === t ? 'bg-tint' : 'bg-canvas'"
              :disabled="picked ? (t === 'DARURAT_HARI_H') !== picked.isToday : false"
              :style="picked && ((t === 'DARURAT_HARI_H') !== picked.isToday) ? 'opacity:.45' : ''"
              @click="form.leaveType = t"
            >
              <span class="block text-caption font-semibold text-text-primary">{{ TYPE_LABEL[t] }}</span>
              <span class="mt-0.5 block text-caption text-text-muted">
                {{ t === 'REGULER_H1' ? 'Wajib surat pengurus inti' : 'Kecelakaan, kedukaan, sakit kronis' }}
              </span>
            </button>
          </div>
        </div>

        <div>
          <label for="reason" class="mb-1.5 block text-caption font-semibold text-text-primary">
            Alasan Izin
          </label>
          <textarea
            id="reason"
            v-model="form.reason"
            rows="3"
            required
            minlength="10"
            placeholder="Jelaskan alasan ketidakhadiran secara ringkas dan jelas."
            class="ds-input resize-none"
          />
        </div>

        <div>
          <label for="letter" class="mb-1.5 block text-caption font-semibold text-text-primary">
            Tautan Surat Izin
            <span v-if="form.leaveType === 'REGULER_H1'" class="text-[#C2410C]">*</span>
            <span v-else class="font-normal text-text-muted">(opsional)</span>
          </label>
          <input
            id="letter"
            v-model="form.letterUrl"
            type="url"
            placeholder="https://drive.google.com/…"
            class="ds-input"
            :required="form.leaveType === 'REGULER_H1'"
          >
        </div>

        <button type="submit" class="ds-btn-dark ds-tap w-full" :disabled="submitting || !form.eventId">
          <CalendarDays :size="18" :stroke-width="2.2" />
          {{ submitting ? 'Mengirim…' : 'Kirim Pengajuan' }}
        </button>
      </form>
    </UiBottomSheet>

  </UiScreen>
</template>
