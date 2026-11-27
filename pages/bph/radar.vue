<script setup lang="ts">
import { ShieldAlert, Radar, Check } from 'lucide-vue-next'
import { errMessage, fmtPercent } from '~/utils/format'

useHead({ title: 'Radar Surat Peringatan · BPH PSKSE UNSRAT' })

const toast = useToast()
const quarter = useState<string>('bph:quarter', () => 'ALL')
const { data, refresh } = await useFetch('/api/bph/dashboard', { query: { quarter }, lazy: false })

const busy = ref<string | null>(null)

async function toggleCounsel(userId: string, level: number, current: boolean) {
  if (busy.value) return
  busy.value = userId
  try {
    await $fetch('/api/bph/sp-radar', {
      method: 'PATCH',
      body: { userId, level, isCounseled: !current },
    })
    toast.success(!current ? 'Ditandai sudah dibina.' : 'Tanda pembinaan dilepas.')
    await refresh()
  } catch (e) {
    toast.error(errMessage(e))
  } finally {
    busy.value = null
  }
}

const LEVEL_UI: Record<number, { bg: string; fg: string }> = {
  1: { bg: '#FEF9C3', fg: '#A16207' },
  2: { bg: '#FEF3C7', fg: '#B45309' },
  3: { bg: '#FFEDD5', fg: '#C2410C' },
}

const grouped = computed(() => {
  const r = data.value?.spRadar ?? []
  return [3, 2, 1].map(level => ({
    level,
    label: level === 3 ? 'SP-3 (Rekomendasi Pemberhentian)' : `SP-${level}`,
    threshold: level * 3,
    items: r.filter(x => x.spLevel === level),
  })).filter(g => g.items.length)
})
</script>

<template>
  <UiScreen>
    <UiScreenHeader
      title="Radar Surat Peringatan"
      subtitle="Ambang batas 3× / 6× / 9× alfa (Pasal 12 Ayat 2)"
      back="/bph"
    />

    <div v-if="grouped.length" class="space-y-5">
      <section v-for="g in grouped" :key="g.level">
        <div class="mb-2.5 flex items-center gap-2">
          <span class="ds-badge" :style="{ backgroundColor: LEVEL_UI[g.level]!.bg, color: LEVEL_UI[g.level]!.fg }">
            {{ g.label }}
          </span>
          <span class="text-caption text-text-muted">≥ {{ g.threshold }} kali alfa · {{ g.items.length }} beswan</span>
        </div>

        <div class="space-y-2.5">
          <article
            v-for="r in g.items"
            :key="r.userId"
            class="ds-card p-4"
            style="border-radius:18px"
          >
            <div class="flex items-start gap-3">
              <span
                class="ds-icon-pill"
                :style="{ backgroundColor: LEVEL_UI[g.level]!.bg, color: LEVEL_UI[g.level]!.fg }"
              ><ShieldAlert :size="18" :stroke-width="2.2" /></span>

              <div class="min-w-0 flex-1">
                <h3 class="text-h2 font-semibold text-text-primary truncate">{{ r.fullName }}</h3>
                <p class="text-caption text-text-muted">
                  {{ r.noReg }} · {{ r.alfa }}× alfa · keaktifan {{ fmtPercent(r.attendancePercent) }}
                </p>
                <p v-if="r.counselNote" class="mt-1.5 rounded-xl bg-canvas px-3 py-2 text-caption text-text-muted">
                  {{ r.counselNote }}
                </p>
              </div>
            </div>

            <button
              type="button"
              class="ds-tap mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 text-caption font-semibold"
              :class="r.isCounseled
                ? 'bg-tint text-emerald-deep'
                : 'bg-canvas text-text-primary'"
              :disabled="busy === r.userId"
              @click="toggleCounsel(r.userId, r.spLevel, r.isCounseled)"
            >
              <Check :size="15" :stroke-width="2.6" />
              {{ r.isCounseled ? 'Sudah dibina / diingatkan' : 'Tandai sudah dibina' }}
            </button>
          </article>
        </div>
      </section>
    </div>

    <UiEmptyState
      v-else
      :icon="Radar"
      illustration="radar"
      title="Radar SP bersih"
      description="Belum ada beswan yang menyentuh ambang batas 3 kali ketidakhadiran tanpa izin."
    />

  </UiScreen>
</template>
