<script setup lang="ts">
import { History, Loader2 } from 'lucide-vue-next'

useHead({ title: 'Riwayat Kegiatan · Portal Presensi PSKSE UNSRAT' })

const route = useRoute()
const router = useRouter()

const FILTERS = [
  { value: 'SEMUA', label: 'Semua' },
  { value: 'HADIR', label: 'Hadir' },
  { value: 'IZIN', label: 'Izin' },
  { value: 'ALFA', label: 'Alfa' },
]

const filter = ref(String(route.query.status ?? 'SEMUA').toUpperCase())
const page = ref(1)

type Item = {
  id: string; title: string; category: string; categoryLabel: string
  dateLabel: string; startTime: string; status: 'HADIR' | 'IZIN' | 'ALFA'
  clock: string; latenessLabel: string | null; latenessTier: string | null
  isIncomplete: boolean; emergencyExempt: boolean; points: number; location: string | null
}

const items = useState<Item[]>('riwayat:items', () => [])
const total = useState<number>('riwayat:total', () => 0)
const hasMore = ref(false)
const loading = ref(false)
const api = useApi()

async function load(reset = false) {
  if (loading.value) return
  loading.value = true
  try {
    const res = await api('/api/beswan/history', {
      query: { page: reset ? 1 : page.value, status: filter.value },
    })
    items.value = reset ? (res.items as Item[]) : [...items.value, ...(res.items as Item[])]
    total.value = res.total
    hasMore.value = res.hasMore
    page.value = res.page
  } finally {
    loading.value = false
  }
}

watch(filter, (v) => {
  page.value = 1
  router.replace({ query: v === 'SEMUA' ? {} : { status: v } })
  load(true)
})

function loadMore() {
  page.value += 1
  load()
}

// Kelompokkan riwayat per bulan (mengurangi tumpukan kartu identik)
const grouped = computed(() => {
  const map = new Map<string, Item[]>()
  for (const it of items.value) {
    const parts = it.dateLabel.trim().split(/\s+/)
    const key = parts.slice(1).join(' ') || 'Lainnya'
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(it)
  }
  return Array.from(map.entries()).map(([month, list]) => ({ month, list }))
})

// Jangan blokir perpindahan tab; tampilkan cache instan lalu segarkan di latar belakang
onMounted(() => { load(true) })
</script>

<template>
  <UiScreen>
    <UiScreenHeader
      title="Riwayat Kegiatan"
      :subtitle="`${total} catatan presensi · rincian poin Pasal 13`"
      back="/"
    />

    <UiSegmentedFilter v-model="filter" :options="FILTERS" class="mb-4" />

    <div v-if="grouped.length" class="space-y-4">
      <section v-for="g in grouped" :key="g.month">
        <h2 class="mb-2 px-1 text-caption font-semibold text-text-muted">{{ g.month }}</h2>
        <div class="ds-card divide-y divide-hairline overflow-hidden" style="border-radius: 22px">
          <UiActivityFeedItem
            v-for="item in g.list"
            :key="item.id"
            :title="item.title"
            :category="item.category"
            :category-label="item.categoryLabel"
            :date-label="item.dateLabel"
            :start-time="item.startTime"
            :status="item.status"
            :clock="item.clock"
            :lateness-label="item.latenessLabel"
            :lateness-tier="item.latenessTier"
            :is-incomplete="item.isIncomplete"
            :emergency-exempt="item.emergencyExempt"
            :points="item.points"
            :location="item.location"
          />
        </div>
      </section>
    </div>

    <UiEmptyState
      v-else-if="!loading"
      :icon="History"
      title="Belum ada riwayat"
      description="Catatan presensi akan muncul setelah panitia menutup kegiatan."
    />

    <!-- Pagination 15 item per halaman -->
    <button
      v-if="hasMore"
      type="button"
      class="ds-btn-ghost ds-tap mt-4 w-full"
      :disabled="loading"
      @click="loadMore"
    >
      <Loader2 v-if="loading" :size="18" class="animate-spin" />
      {{ loading ? 'Memuat…' : 'Muat 15 Kegiatan Berikutnya' }}
    </button>

    <p v-else-if="items.length" class="mt-4 text-center text-caption text-text-muted">
      Seluruh riwayat telah ditampilkan.
    </p>

  </UiScreen>
</template>
