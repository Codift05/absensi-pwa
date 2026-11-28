<script setup lang="ts">
import {
  Check, X, Link2, NotebookPen, Hourglass, Plus, Search, Inbox, ArrowUpRight,
} from 'lucide-vue-next'
import { errMessage } from '~/utils/format'

useHead({ title: 'Verifikasi · BPH PSKSE UNSRAT' })

const toast = useToast()

const TABS = [
  { value: 'izin', label: 'Izin' },
  { value: 'proker', label: 'Poin Proker' },
  { value: 'insiden', label: 'Insiden' },
]
const tab = ref('izin')

/* ------------------------------------------------------------ Izin */

const leaveStatus = ref('PENDING')
const LEAVE_FILTERS = [
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'REJECTED', label: 'Ditolak' },
]
const busyId = ref<string | null>(null)

const { data: leaves, refresh: refreshLeaves } = await useFetch('/api/bph/leaves', {
  query: { status: leaveStatus },
  lazy: true,
  getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
})
onMounted(() => {
  if (leaves.value) refreshLeaves()
})

async function review(id: string, action: 'APPROVE' | 'REJECT') {
  if (busyId.value) return
  let note: string | null = ''
  if (action === 'REJECT') {
    note = prompt('Alasan penolakan (opsional):')
    if (note === null) return
  }
  busyId.value = id
  try {
    await $fetch(`/api/bph/leaves/${id}`, { method: 'PATCH', body: { action, note } })
    toast.success(action === 'APPROVE' ? 'Izin disetujui.' : 'Izin ditolak.')
    await refreshLeaves()
  } catch (e) {
    toast.error(errMessage(e))
  } finally {
    busyId.value = null
  }
}

/* ------------------------------------------------- Pencarian beswan */

const memberQuery = ref('')
const memberDebounced = ref('')
let mTimer: ReturnType<typeof setTimeout> | undefined
watch(memberQuery, (v) => {
  clearTimeout(mTimer)
  mTimer = setTimeout(() => { memberDebounced.value = v }, 300)
})
const { data: members } = await useFetch('/api/bph/members', {
  query: { q: memberDebounced },
  lazy: true,
})

/* ------------------------------------------------------ Poin proker */

const bonusSheet = ref(false)
const bonusBusy = ref(false)
const bonus = reactive({ userId: '', activityName: '', points: 5, notes: '' })

async function submitBonus() {
  if (bonusBusy.value) return
  bonusBusy.value = true
  try {
    await $fetch('/api/bph/bonus', { method: 'POST', body: { ...bonus } })
    toast.success('Poin program kerja berhasil ditambahkan.')
    bonusSheet.value = false
    bonus.activityName = ''
    bonus.notes = ''
  } catch (e) {
    toast.error(errMessage(e))
  } finally {
    bonusBusy.value = false
  }
}

/* --------------------------------------------------------- Insiden */

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Makassar' })
const incidentSheet = ref(false)
const incidentBusy = ref(false)
const incident = reactive({
  userId: '', incidentDate: today, location: '', chronology: '', evidenceNotes: '', isCounseled: false,
})

const { data: incidents, refresh: refreshIncidents } = await useFetch('/api/bph/incidents', { lazy: true })

async function submitIncident() {
  if (incidentBusy.value) return
  incidentBusy.value = true
  try {
    await $fetch('/api/bph/incidents', { method: 'POST', body: { ...incident } })
    toast.success('Catatan insiden tersimpan.')
    incidentSheet.value = false
    incident.chronology = ''
    incident.evidenceNotes = ''
    incident.location = ''
    await refreshIncidents()
  } catch (e) {
    toast.error(errMessage(e))
  } finally {
    incidentBusy.value = false
  }
}

const TYPE_LABEL = { REGULER_H1: 'Reguler H-1', DARURAT_HARI_H: 'Darurat Hari-H' } as const
</script>

<template>
  <UiScreen>
    <UiScreenHeader title="Verifikasi & Pembinaan" subtitle="Izin, poin proker, dan catatan insiden" back="/bph" />

    <UiSegmentedFilter v-model="tab" :options="TABS" class="mb-3" />

    <!-- ============================ IZIN ============================ -->
    <template v-if="tab === 'izin'">
      <!-- Sub-filter teks bergaris bawah (menghindari dua tumpuk pil hitam) -->
      <div class="mb-3 flex gap-5 border-b border-hairline px-1">
        <button
          v-for="f in LEAVE_FILTERS"
          :key="f.value"
          type="button"
          class="relative pb-2.5 text-caption font-semibold transition-colors"
          :class="leaveStatus === f.value ? 'text-ink' : 'text-text-muted hover:text-ink'"
          @click="leaveStatus = f.value"
        >
          {{ f.label }}
          <span
            v-if="leaveStatus === f.value"
            aria-hidden="true"
            class="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-ink"
          />
        </button>
      </div>

      <div v-if="leaves?.items?.length" class="ds-card divide-y divide-hairline overflow-hidden" style="border-radius:20px">
        <article v-for="l in leaves.items" :key="l.id" class="px-4 py-3.5">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-body font-semibold text-text-primary truncate">{{ l.fullName }}</h3>
              <p class="text-[11px] text-text-muted">{{ l.noReg }} · {{ TYPE_LABEL[l.leaveType] }}</p>
            </div>
            <span
              class="shrink-0 text-[11px] font-semibold tabular-nums"
              :style="l.quotaFull ? 'color:#C2410C' : 'color:#5B6472'"
            >Kuota {{ l.quotaLabel }}</span>
          </div>

          <p class="mt-2 text-caption font-semibold text-text-primary">
            {{ l.eventTitle }} · <span class="font-normal text-text-muted">{{ l.dateLabel }}</span>
          </p>
          <p class="mt-0.5 text-caption text-text-muted leading-relaxed">{{ l.reason }}</p>

          <div v-if="l.approvalStatus === 'PENDING' || l.letterUrl" class="mt-2.5 flex items-center justify-between gap-2">
            <a
              v-if="l.letterUrl" :href="l.letterUrl" target="_blank" rel="noopener noreferrer"
              class="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-emerald-deep"
            >
              <Link2 :size="12" :stroke-width="2.2" /> Surat izin <ArrowUpRight :size="11" :stroke-width="2.2" />
            </a>
            <span v-else />

            <div v-if="l.approvalStatus === 'PENDING'" class="flex items-center gap-1.5">
              <button
                type="button"
                class="ds-tap inline-flex h-8 items-center gap-1 rounded-full bg-canvas px-3 text-[11px] font-semibold text-text-primary"
                :disabled="busyId === l.id"
                @click="review(l.id, 'REJECT')"
              >
                <X :size="12" :stroke-width="2.4" /> Tolak
              </button>
              <button
                type="button"
                class="ds-tap inline-flex h-8 items-center gap-1 rounded-full bg-[#A3F752] px-3.5 text-[11px] font-semibold text-[#111111]"
                :disabled="busyId === l.id"
                @click="review(l.id, 'APPROVE')"
              >
                <Check :size="12" :stroke-width="2.4" /> Setujui
              </button>
            </div>
          </div>

          <p v-if="l.approvalStatus !== 'PENDING' && l.reviewNote" class="mt-1.5 border-l-2 border-hairline pl-2.5 text-caption text-text-muted">
            Catatan: {{ l.reviewNote }}
          </p>
        </article>
      </div>

      <UiEmptyState
        v-else
        :icon="Hourglass"
        title="Tidak ada pengajuan"
        description="Antrean verifikasi izin pada filter ini kosong."
      />
    </template>

    <!-- ========================= POIN PROKER ========================= -->
    <template v-else-if="tab === 'proker'">
      <div class="bg-ink p-4 text-white" style="border-radius:22px">
        <p class="text-[11px] font-medium text-white/60">Pasal 13 · Bonus Divisi</p>
        <h3 class="mt-0.5 text-body font-semibold text-white">Poin Tambahan Program Kerja</h3>
        <p class="mt-1 text-caption text-white/75 leading-relaxed">
          Diberikan untuk pelaksanaan program kerja divisi non-kepanitiaan.
        </p>
        <button
          type="button"
          class="ds-tap mt-3.5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-white text-caption font-semibold text-ink"
          @click="bonusSheet = true"
        >
          <Plus :size="15" :stroke-width="2.4" /> Berikan Poin Proker
        </button>
      </div>
    </template>

    <!-- ============================ INSIDEN ========================== -->
    <template v-else>
      <button
        type="button"
        class="ds-tap mb-3.5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-caption font-semibold text-white"
        @click="incidentSheet = true"
      >
        <NotebookPen :size="16" :stroke-width="2.2" /> Catat Dugaan Pelanggaran
      </button>

      <div v-if="incidents?.items?.length" class="ds-card divide-y divide-hairline overflow-hidden" style="border-radius:20px">
        <article v-for="i in incidents.items" :key="i.id" class="px-4 py-3.5">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-body font-semibold text-text-primary truncate">{{ i.fullName }}</h3>
              <p class="text-[11px] text-text-muted">
                {{ i.noReg }} · {{ i.dateLabel }}<template v-if="i.location"> · {{ i.location }}</template>
              </p>
            </div>
            <span
              class="shrink-0 text-[11px] font-semibold"
              :style="i.isCounseled ? 'color:#111111' : 'color:#5B6472'"
            >{{ i.isCounseled ? 'Sudah dibina' : 'Belum dibina' }}</span>
          </div>
          <p class="mt-1.5 text-caption text-text-primary leading-relaxed">{{ i.chronology }}</p>
          <p v-if="i.evidenceNotes" class="mt-1 text-[11px] text-text-muted">
            Bukti: {{ i.evidenceNotes }}
          </p>
        </article>
      </div>

      <UiEmptyState
        v-else
        :icon="Inbox"
        title="Belum ada catatan insiden"
        description="Catatan ini terpisah dari penilaian keaktifan dan masuk ke Bagian 4 Laporan Yayasan."
      />
    </template>

    <!-- =================== Sheet: Poin Proker =================== -->
    <UiBottomSheet :open="bonusSheet" title="Poin Program Kerja" @close="bonusSheet = false">
      <form class="space-y-4" @submit.prevent="submitBonus">
        <div>
          <label for="bq" class="mb-1.5 block text-caption font-semibold text-text-primary">Cari Beswan</label>
          <div class="relative">
            <Search :size="17" :stroke-width="2" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
            <input id="bq" v-model="memberQuery" type="search" placeholder="Nama atau No. Registrasi" class="ds-input pl-11">
          </div>
        </div>

        <div>
          <label for="bu" class="mb-1.5 block text-caption font-semibold text-text-primary">Beswan</label>
          <select id="bu" v-model="bonus.userId" required class="ds-input">
            <option value="" disabled>Pilih beswan</option>
            <option v-for="m in members?.items ?? []" :key="m.id" :value="m.id">
              {{ m.fullName }} · {{ m.noReg }}
            </option>
          </select>
        </div>

        <div>
          <label for="ba" class="mb-1.5 block text-caption font-semibold text-text-primary">Nama Program Kerja</label>
          <input id="ba" v-model="bonus.activityName" required placeholder="Sabua Mengajar, Divisi Sosial" class="ds-input">
        </div>

        <div>
          <label for="bp" class="mb-1.5 block text-caption font-semibold text-text-primary">Jumlah Poin</label>
          <input id="bp" v-model.number="bonus.points" type="number" min="1" max="100" required class="ds-input">
        </div>

        <div>
          <label for="bn" class="mb-1.5 block text-caption font-semibold text-text-primary">Catatan</label>
          <textarea id="bn" v-model="bonus.notes" rows="2" class="ds-input resize-none" placeholder="Opsional" />
        </div>

        <button type="submit" class="ds-btn-dark ds-tap w-full" :disabled="bonusBusy || !bonus.userId">
          {{ bonusBusy ? 'Menyimpan…' : 'Simpan Poin Proker' }}
        </button>
      </form>
    </UiBottomSheet>

    <!-- =================== Sheet: Insiden =================== -->
    <UiBottomSheet :open="incidentSheet" title="Catatan Dugaan Pelanggaran" @close="incidentSheet = false">
      <form class="space-y-4" @submit.prevent="submitIncident">
        <div>
          <label for="iq" class="mb-1.5 block text-caption font-semibold text-text-primary">Cari Beswan</label>
          <div class="relative">
            <Search :size="17" :stroke-width="2" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
            <input id="iq" v-model="memberQuery" type="search" placeholder="Nama atau No. Registrasi" class="ds-input pl-11">
          </div>
        </div>

        <div>
          <label for="iu" class="mb-1.5 block text-caption font-semibold text-text-primary">Beswan</label>
          <select id="iu" v-model="incident.userId" required class="ds-input">
            <option value="" disabled>Pilih beswan</option>
            <option v-for="m in members?.items ?? []" :key="m.id" :value="m.id">
              {{ m.fullName }} · {{ m.noReg }}
            </option>
          </select>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="id2" class="mb-1.5 block text-caption font-semibold text-text-primary">Tanggal</label>
            <input id="id2" v-model="incident.incidentDate" type="date" required class="ds-input">
          </div>
          <div>
            <label for="il" class="mb-1.5 block text-caption font-semibold text-text-primary">Lokasi</label>
            <input id="il" v-model="incident.location" class="ds-input" placeholder="Opsional">
          </div>
        </div>

        <div>
          <label for="ic" class="mb-1.5 block text-caption font-semibold text-text-primary">Kronologi</label>
          <textarea
            id="ic" v-model="incident.chronology" rows="4" required minlength="20"
            class="ds-input resize-none" placeholder="Uraikan kronologi kejadian secara objektif."
          />
        </div>

        <div>
          <label for="ie" class="mb-1.5 block text-caption font-semibold text-text-primary">Catatan Bukti</label>
          <textarea id="ie" v-model="incident.evidenceNotes" rows="2" class="ds-input resize-none" placeholder="Opsional" />
        </div>

        <label class="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
          <span class="text-caption font-semibold text-text-primary">Sudah dibina / diingatkan pengurus</span>
          <input v-model="incident.isCounseled" type="checkbox" class="h-5 w-5 accent-[#A3F752]">
        </label>

        <button type="submit" class="ds-btn-dark ds-tap w-full" :disabled="incidentBusy || !incident.userId">
          {{ incidentBusy ? 'Menyimpan…' : 'Simpan Catatan' }}
        </button>
      </form>
    </UiBottomSheet>

  </UiScreen>
</template>
