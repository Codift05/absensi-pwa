<script setup lang="ts">
import {
  CheckCircle2, XCircle, Link2, Gift, NotebookPen, Hourglass, Plus, Search, Inbox,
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
  lazy: false,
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

    <UiSegmentedFilter v-model="tab" :options="TABS" class="mb-4" />

    <!-- ============================ IZIN ============================ -->
    <template v-if="tab === 'izin'">
      <UiSegmentedFilter v-model="leaveStatus" :options="LEAVE_FILTERS" class="mb-4" />

      <div v-if="leaves?.items?.length" class="space-y-2.5">
        <article v-for="l in leaves.items" :key="l.id" class="ds-card p-4" style="border-radius:18px">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-h2 font-semibold text-text-primary truncate">{{ l.fullName }}</h3>
              <p class="text-caption text-text-muted">{{ l.noReg }}</p>
            </div>
            <span
              class="ds-badge shrink-0"
              :style="l.quotaFull ? 'background:#FFEDD5;color:#C2410C' : 'background:#F3F4F6;color:#4B5563'"
            >Kuota {{ l.quotaLabel }}</span>
          </div>

          <div class="mt-2.5 rounded-2xl bg-canvas p-3">
            <p class="text-caption font-semibold text-text-primary">{{ l.eventTitle }}</p>
            <p class="text-caption text-text-muted">{{ l.dateLabel }}</p>
            <div class="mt-1.5 flex flex-wrap gap-1.5">
              <span class="ds-badge bg-surface text-text-muted">{{ TYPE_LABEL[l.leaveType] }}</span>
            </div>
            <p class="mt-2 text-body text-text-primary">{{ l.reason }}</p>
            <a
              v-if="l.letterUrl" :href="l.letterUrl" target="_blank" rel="noopener noreferrer"
              class="mt-1 inline-flex min-h-[44px] items-center gap-1 text-caption font-semibold text-emerald-deep"
            >
              <Link2 :size="13" :stroke-width="2.2" /> Buka surat izin
            </a>
          </div>

          <div v-if="l.approvalStatus === 'PENDING'" class="mt-3 flex gap-2">
            <button
              type="button" class="ds-btn-primary ds-tap flex-1" style="min-height:44px;padding:11px 16px"
              :disabled="busyId === l.id" @click="review(l.id, 'APPROVE')"
            >
              <CheckCircle2 :size="16" :stroke-width="2.2" /> Setujui
            </button>
            <button
              type="button" class="ds-btn-ghost ds-tap flex-1" style="min-height:44px"
              :disabled="busyId === l.id" @click="review(l.id, 'REJECT')"
            >
              <XCircle :size="16" :stroke-width="2.2" /> Tolak
            </button>
          </div>

          <p v-else-if="l.reviewNote" class="mt-2.5 rounded-xl bg-canvas px-3 py-2 text-caption text-text-muted">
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
      <div class="ds-card mb-4 p-4">
        <div class="flex items-start gap-3">
          <span class="ds-icon-pill bg-tint text-emerald-deep" aria-hidden="true"><Gift :size="18" :stroke-width="2" /></span>
          <div>
            <h3 class="text-h2 font-semibold text-text-primary">Poin Tambahan Program Kerja</h3>
            <p class="mt-0.5 text-body text-text-muted">
              Diberikan untuk pelaksanaan program kerja divisi non-kepanitiaan (PROKER_BONUS, Pasal 13).
            </p>
          </div>
        </div>
        <button type="button" class="ds-btn-primary ds-tap mt-4 w-full" @click="bonusSheet = true">
          <Plus :size="18" :stroke-width="2.4" /> Berikan Poin Proker
        </button>
      </div>
    </template>

    <!-- ============================ INSIDEN ========================== -->
    <template v-else>
      <button type="button" class="ds-btn-dark ds-tap mb-4 w-full" @click="incidentSheet = true">
        <NotebookPen :size="18" :stroke-width="2.2" /> Catat Dugaan Pelanggaran
      </button>

      <div v-if="incidents?.items?.length" class="space-y-2.5">
        <article v-for="i in incidents.items" :key="i.id" class="ds-card p-4" style="border-radius:18px">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-h2 font-semibold text-text-primary truncate">{{ i.fullName }}</h3>
              <p class="text-caption text-text-muted">
                {{ i.noReg }} · {{ i.dateLabel }}<template v-if="i.location"> · {{ i.location }}</template>
              </p>
            </div>
            <span
              class="ds-badge shrink-0"
              :style="i.isCounseled ? 'background:#D1FAE5;color:#047857' : 'background:#F3F4F6;color:#4B5563'"
            >{{ i.isCounseled ? 'Sudah dibina' : 'Belum dibina' }}</span>
          </div>
          <p class="mt-2 text-body text-text-primary">{{ i.chronology }}</p>
          <p v-if="i.evidenceNotes" class="mt-1.5 text-caption text-text-muted">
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
          <input v-model="incident.isCounseled" type="checkbox" class="h-5 w-5 accent-[#10B981]">
        </label>

        <button type="submit" class="ds-btn-dark ds-tap w-full" :disabled="incidentBusy || !incident.userId">
          {{ incidentBusy ? 'Menyimpan…' : 'Simpan Catatan' }}
        </button>
      </form>
    </UiBottomSheet>

  </UiScreen>
</template>
