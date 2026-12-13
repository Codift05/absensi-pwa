<script setup lang="ts">
import { Search, ChevronRight, Users } from 'lucide-vue-next'

useHead({ title: 'Kelola Beswan · BPH PSKSE UNSRAT' })

const search = ref('')
const debounced = ref('')
const page = ref(1)

/* Debounce 300 ms, sama seperti pencarian di halaman lain. */
let timer: ReturnType<typeof setTimeout> | undefined
watch(search, (v) => {
  clearTimeout(timer)
  timer = setTimeout(() => { debounced.value = v; page.value = 1 }, 300)
})

const { data, pending } = await useFetch('/api/bph/members', {
  query: { q: debounced, page },
  lazy: false,
})

const GROUP = { REGULER: 'Reguler', KOAS_PROFESI: 'Koas & Profesi' }
</script>

<template>
  <UiScreen>
    <UiScreenHeader
      title="Kelola Beswan"
      subtitle="Lihat dan betulkan catatan presensi tiap beswan"
      back="/bph"
    />

    <div class="relative mb-3">
      <Search
        :size="17" :stroke-width="2" aria-hidden="true"
        class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted"
      />
      <input
        v-model="search"
        type="search"
        placeholder="Cari nama atau Nomor Registrasi…"
        class="ds-input pl-11"
      >
    </div>

    <p class="mb-2 text-[11px] text-text-muted">
      {{ data?.total ?? 0 }} beswan aktif. Ketuk salah satu untuk melihat seluruh
      riwayatnya dan membetulkan catatan yang keliru.
    </p>

    <section v-if="data?.items?.length" class="ds-card overflow-hidden" style="border-radius:22px">
      <div class="divide-y divide-hairline">
        <NuxtLink
          v-for="m in data.items"
          :key="m.id"
          :to="`/bph/beswan/${m.id}`"
          class="ds-tap flex items-center gap-3 px-4 py-3"
        >
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-1.5 text-caption font-semibold text-text-primary">
              <span class="truncate">{{ m.fullName }}</span>
              <span
                v-if="m.isSuperAdmin"
                class="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold text-white"
              >Super Admin</span>
              <span
                v-else-if="m.canManageOrg"
                class="shrink-0 rounded-full bg-tint px-2 py-0.5 text-[10px] font-bold text-emerald-deep"
              >Kelola</span>
              <span
                v-if="m.isComdev"
                class="shrink-0 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-emerald-deep"
              >COMDEV</span>
            </span>
            <span class="block text-[11px] text-text-muted truncate">
              {{ m.noReg }} · {{ GROUP[m.studyGroup] }}<template v-if="m.position"> · {{ m.position }}</template>
            </span>
          </span>
          <ChevronRight :size="16" :stroke-width="2.2" class="shrink-0 text-text-muted" aria-hidden="true" />
        </NuxtLink>
      </div>
    </section>

    <UiEmptyState
      v-else-if="!pending"
      :icon="Users"
      title="Beswan tidak ditemukan"
      description="Coba kata kunci lain, atau kosongkan pencarian untuk melihat seluruh daftar."
    />

    <div v-if="data && data.totalPages > 1" class="mt-4 flex items-center justify-between gap-3">
      <button type="button" class="ds-btn-ghost ds-tap" :disabled="page <= 1" @click="page = Math.max(1, page - 1)">
        Sebelumnya
      </button>
      <span class="text-caption text-text-muted">Halaman {{ data.page }} / {{ data.totalPages }}</span>
      <button type="button" class="ds-btn-ghost ds-tap" :disabled="!data.hasMore" @click="page = page + 1">
        Berikutnya
      </button>
    </div>
  </UiScreen>
</template>
