<script setup lang="ts">
import { ShieldAlert, Radar, Check } from 'lucide-vue-next'
import { errMessage, fmtPercent } from '~/utils/format'

useHead({ title: 'Radar Surat Peringatan · BPH PSKSE UNSRAT' })

const toast = useToast()
const quarter = useState<string>('bph:quarter', () => 'ALL')
const { data, refresh } = await useFetch('/api/bph/dashboard', {
  query: { quarter },
  lazy: true,
  getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
})
onMounted(() => {
  if (data.value) refresh()
})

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

        <div class="ds-card divide-y divide-hairline overflow-hidden" style="border-radius:22px">
          <article
            v-for="r in g.items"
            :key="r.userId"
            class="p-4"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <h3 class="text-body font-semibold text-text-primary truncate">{{ r.fullName }}</h3>
                <p class="text-caption text-text-muted">
                  {{ r.noReg }} · {{ r.alfa }}× alfa · keaktifan {{ fmtPercent(r.attendancePercent) }}
                </p>
                <p v-if="r.counselNote" class="mt-1.5 border-l-2 border-hairline pl-3 text-caption text-text-muted">
                  {{ r.counselNote }}
                </p>
              </div>
              <ShieldAlert
                :size="18"
                :stroke-width="2"
                class="mt-0.5 shrink-0"
                :style="{ color: LEVEL_UI[g.level]!.fg }"
                aria-hidden="true"
              />
            </div>

            <button
              type="button"
              class="ds-tap mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full px-4 text-caption font-semibold"
              :class="r.isCounseled
                ? 'bg-tint text-emerald-deep'
                : 'bg-ink text-white'"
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
