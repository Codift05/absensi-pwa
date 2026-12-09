<script setup lang="ts">
import { AlertTriangle, PencilLine, CheckCircle2, ShieldCheck } from 'lucide-vue-next'
import { errMessage, fmtPoints, fmtPercent } from '~/utils/format'

const route = useRoute()
const toast = useToast()
const { isSuperAdmin, user: me } = useAuth()
const id = computed(() => String(route.params.id))

const togglingAccess = ref(false)
async function toggleOrgAccess() {
  if (!data.value || togglingAccess.value) return
  togglingAccess.value = true
  const next = !data.value.profile.canManageOrg
  try {
    await $fetch(`/api/bph/members/${id.value}/access`, {
      method: 'PATCH',
      body: { canManageOrg: next },
    })
    toast.success(next ? 'Akses Kelola Paguyuban diaktifkan.' : 'Akses Kelola Paguyuban dicabut.')
    await refresh()
  } catch (e) {
    toast.error(errMessage(e, 'Gagal mengubah izin akses.'))
  } finally {
    togglingAccess.value = false
  }
}

const { data, refresh, pending, error } = await useFetch(() => `/api/bph/members/${id.value}`, { lazy: false })

useHead({ title: () => `${data.value?.profile.fullName ?? 'Beswan'} · BPH PSKSE UNSRAT` })

const GROUP = { REGULER: 'Reguler', KOAS_PROFESI: 'Koas & Profesi' }

const STATUS_UI: Record<string, { label: string; cls: string }> = {
  HADIR: { label: 'Hadir', cls: 'bg-tint text-emerald-deep' },
  IZIN: { label: 'Izin', cls: 'bg-[#E0E7FF] text-[#3730A3]' },
  ALFA: { label: 'Alfa', cls: 'bg-coral-tint text-coral-ink' },
}

/* ------------------------------------------------- Formulir koreksi */

type Baris = NonNullable<typeof data.value>['timeline'][number]

const sheet = ref(false)
const saving = ref(false)
const target = ref<Baris | null>(null)
const form = reactive({
  status: 'HADIR' as 'HADIR' | 'IZIN' | 'ALFA',
  arrivedAt: '',
  isIncomplete: false,
  emergencyExempt: false,
  reason: '',
})

function buka(b: Baris) {
  target.value = b
  form.status = (b.status ?? 'HADIR') as typeof form.status
  form.arrivedAt = b.status === 'HADIR' && b.clock !== '-' ? b.clock : b.startTime
  form.isIncomplete = b.isIncomplete
  form.emergencyExempt = b.emergencyExempt
  form.reason = ''
  sheet.value = true
}

async function simpan() {
  if (saving.value || !target.value) return
  saving.value = true
  try {
    const res = await $fetch(`/api/bph/members/${id.value}/attendance`, {
      method: 'PUT',
      body: { eventId: target.value.eventId, ...form },
    })
    toast.success(`Tersimpan: ${res.status}, ${fmtPoints(res.points)} poin.`)
    sheet.value = false
    await refresh()
  } catch (e) {
    toast.error(errMessage(e, 'Koreksi gagal disimpan.'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UiScreen>
    <UiScreenHeader
      :title="data?.profile.fullName ?? 'Memuat…'"
      :subtitle="data ? `${data.profile.noReg} · ${GROUP[data.profile.studyGroup]}` : ''"
      back="/bph/beswan"
    />

    <UiErrorState
      v-if="error"
      :error="error"
      what="berkas beswan"
      :retrying="pending"
      class="mb-4"
      @retry="refresh()"
    />

    <template v-else-if="data">
      <!-- Ringkasan -->
      <section class="ds-card mb-3 overflow-hidden" style="border-radius:22px">
        <div class="grid grid-cols-3 divide-x divide-hairline">
          <div class="px-3 py-3 text-center">
            <p class="text-[11px] text-text-muted">Total Poin</p>
            <p class="text-h2 font-bold tabular-nums text-text-primary">
              {{ fmtPoints(data.recap?.totalPoints ?? 0) }}
            </p>
          </div>
          <div class="px-3 py-3 text-center">
            <p class="text-[11px] text-text-muted">Keaktifan</p>
            <p class="text-h2 font-bold tabular-nums text-text-primary">
              {{ fmtPercent(data.recap?.attendancePercent ?? 0) }}
            </p>
          </div>
          <div class="px-3 py-3 text-center">
            <p class="text-[11px] text-text-muted">Kuota Izin</p>
            <p class="text-h2 font-bold tabular-nums text-text-primary">
              {{ data.quota.used }}<span class="text-caption font-medium text-text-muted">/{{ data.quota.max }}</span>
            </p>
          </div>
        </div>
        <div class="border-t border-hairline px-4 py-2.5 text-[11px] text-text-muted">
          {{ data.recap?.hadir ?? 0 }} hadir · {{ data.recap?.izin ?? 0 }} izin ·
          {{ data.recap?.alfa ?? 0 }} alfa dari {{ data.recap?.accountableEvents ?? 0 }} kegiatan tanggungannya
        </div>
      </section>

      <!-- Kontrol izin Kelola Paguyuban (khusus Super Admin) -->
      <section
        v-if="isSuperAdmin && data.profile.id !== me?.id"
        class="ds-card mb-3 flex items-center justify-between gap-3 px-4 py-3.5"
        style="border-radius:20px"
      >
        <div class="min-w-0">
          <p class="flex items-center gap-1.5 text-caption font-semibold text-text-primary">
            <ShieldCheck :size="15" :stroke-width="2.2" class="text-emerald-deep" />
            Akses Kelola Paguyuban
          </p>
          <p class="mt-0.5 text-[11px] text-text-muted">
            {{ data.profile.canManageOrg ? 'Diizinkan membuka portal Kelola Paguyuban.' : 'Hanya dapat mengakses portal Beswan Pribadi.' }}
          </p>
        </div>
        <button
          type="button"
          class="ds-tap shrink-0 rounded-full px-3.5 py-2 text-caption font-semibold"
          :class="data.profile.canManageOrg ? 'bg-coral-tint text-coral-ink' : 'bg-[#A3F752] text-[#111111]'"
          :disabled="togglingAccess"
          @click="toggleOrgAccess"
        >
          {{ togglingAccess ? 'Menyimpan…' : data.profile.canManageOrg ? 'Cabut Izin' : 'Izinkan' }}
        </button>
      </section>

      <!-- Peringatan kegiatan tanpa catatan -->
      <div
        v-if="data.missingCount > 0"
        class="mb-3 flex items-start gap-2.5 rounded-[18px] bg-amber-tint px-4 py-3"
      >
        <AlertTriangle :size="15" :stroke-width="2.2" class="mt-0.5 shrink-0 text-amber-ink" aria-hidden="true" />
        <p class="text-[11px] text-amber-ink">
          {{ data.missingCount }} kegiatan belum punya catatan presensi untuk beswan ini, biasanya karena
          ia bergabung setelah kegiatan tersebut ditutup. Kegiatan itu tidak dihitung sebagai
          tanggungannya. Ketuk barisnya bila memang perlu dicatat.
        </p>
      </div>

      <!-- Riwayat lengkap, termasuk yang belum punya catatan -->
      <h2 class="mb-2 text-body font-semibold text-text-primary">Riwayat Presensi</h2>

      <section class="ds-card mb-4 overflow-hidden" style="border-radius:22px">
        <div class="divide-y divide-hairline">
          <button
            v-for="b in data.timeline"
            :key="b.eventId"
            type="button"
            class="ds-tap flex w-full items-center gap-3 px-4 py-3 text-left"
            @click="buka(b)"
          >
            <span class="min-w-0 flex-1">
              <span class="block text-caption font-semibold text-text-primary truncate">{{ b.title }}</span>
              <span class="block text-[11px] text-text-muted truncate">
                {{ b.dateLabel }} · {{ b.categoryLabel }}
                <template v-if="b.status === 'HADIR' && b.clock !== '-'"> · masuk {{ b.clock }}</template>
                <template v-if="b.latenessLabel && b.lateMinutes > 30"> · {{ b.latenessLabel }}</template>
                <template v-if="b.corrected"> · dikoreksi BPH</template>
              </span>
            </span>

            <span class="flex shrink-0 items-center gap-2">
              <span v-if="b.status" class="ds-badge" :class="STATUS_UI[b.status]!.cls">
                {{ STATUS_UI[b.status]!.label }}
              </span>
              <span v-else class="ds-badge bg-canvas text-text-muted">Belum tercatat</span>

              <span class="w-12 text-right text-caption font-bold tabular-nums text-text-primary">
                <template v-if="b.points !== null">{{ fmtPoints(b.points) }}</template>
                <template v-else>—</template>
              </span>

              <PencilLine :size="14" :stroke-width="2.2" class="text-text-muted" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      <!-- Pengajuan izin -->
      <template v-if="data.leaves.length">
        <h2 class="mb-2 text-body font-semibold text-text-primary">Pengajuan Izin</h2>
        <section class="ds-card mb-2 overflow-hidden" style="border-radius:22px">
          <div class="divide-y divide-hairline">
            <div v-for="l in data.leaves" :key="l.id" class="px-4 py-3">
              <div class="flex items-start justify-between gap-3">
                <span class="min-w-0">
                  <span class="block text-caption font-semibold text-text-primary truncate">{{ l.eventTitle }}</span>
                  <span class="block text-[11px] text-text-muted">{{ l.dateLabel }}</span>
                </span>
                <span class="ds-badge shrink-0" :class="l.approvalStatus === 'APPROVED'
                  ? 'bg-tint text-emerald-deep'
                  : l.approvalStatus === 'REJECTED' ? 'bg-coral-tint text-coral-ink' : 'bg-amber-tint text-amber-ink'">
                  {{ l.approvalStatus === 'APPROVED' ? 'Disetujui' : l.approvalStatus === 'REJECTED' ? 'Ditolak' : 'Menunggu' }}
                </span>
              </div>
              <p class="mt-1 text-[11px] text-text-muted">{{ l.reason }}</p>
            </div>
          </div>
        </section>
      </template>
    </template>

    <!-- Formulir koreksi -->
    <UiBottomSheet :open="sheet" title="Betulkan Catatan Presensi" @close="sheet = false">
      <form v-if="target" class="space-y-4" @submit.prevent="simpan">
        <div class="rounded-2xl bg-canvas px-4 py-3">
          <p class="text-caption font-semibold text-text-primary">{{ target.title }}</p>
          <p class="text-[11px] text-text-muted">
            {{ target.dateLabel }} · mulai {{ target.startTime }} WITA ·
            poin penuh +{{ target.basePoints }} · alfa {{ target.alfaPenalty }}
          </p>
        </div>

        <div>
          <span class="mb-1.5 block text-caption font-semibold text-text-primary">Status Kehadiran</span>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="s in (['HADIR', 'IZIN', 'ALFA'] as const)"
              :key="s"
              type="button"
              class="ds-tap rounded-2xl px-3 py-2.5 text-caption font-semibold"
              :class="form.status === s ? 'bg-ink text-white' : 'bg-canvas text-text-primary'"
              @click="form.status = s"
            >{{ STATUS_UI[s]!.label }}</button>
          </div>
        </div>

        <template v-if="form.status === 'HADIR'">
          <div>
            <label for="jam" class="mb-1.5 block text-caption font-semibold text-text-primary">
              Jam datang sebenarnya
            </label>
            <input id="jam" v-model="form.arrivedAt" type="time" class="ds-input">
            <p class="mt-1 text-[11px] text-text-muted">
              Dipakai menghitung keterlambatan menurut Pasal 13: sampai 30 menit poin penuh,
              menit ke-31 sampai 60 setengah poin, lebih dari satu jam menjadi 1 poin.
            </p>
          </div>

          <label class="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
            <span class="text-caption font-semibold text-text-primary">Tidak mengikuti sampai tuntas</span>
            <input v-model="form.isIncomplete" type="checkbox" class="h-5 w-5 accent-[#047857]">
          </label>

          <label v-if="form.isIncomplete" class="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
            <span class="min-w-0">
              <span class="block text-caption font-semibold text-text-primary">Ada bukti darurat terverifikasi</span>
              <span class="block text-[11px] text-text-muted">Poin dikembalikan penuh</span>
            </span>
            <input v-model="form.emergencyExempt" type="checkbox" class="h-5 w-5 accent-[#047857]">
          </label>
        </template>

        <div>
          <label for="alasan" class="mb-1.5 block text-caption font-semibold text-text-primary">
            Alasan koreksi <span class="text-coral-ink">*</span>
          </label>
          <textarea
            id="alasan"
            v-model="form.reason"
            rows="3"
            required
            minlength="5"
            placeholder="Contoh: beswan hadir namun QR tidak terbaca, dikonfirmasi panitia lapangan."
            class="ds-input resize-none"
          />
          <p class="mt-1 text-[11px] text-text-muted">
            Tersimpan bersama namamu dan waktu koreksi, karena status presensi ikut menentukan
            rekomendasi Surat Peringatan ke Yayasan.
          </p>
        </div>

        <button type="submit" class="ds-btn-dark ds-tap w-full" :disabled="saving || form.reason.trim().length < 5">
          <CheckCircle2 :size="17" :stroke-width="2.2" aria-hidden="true" />
          {{ saving ? 'Menyimpan…' : 'Simpan Koreksi' }}
        </button>
      </form>
    </UiBottomSheet>
  </UiScreen>
</template>
