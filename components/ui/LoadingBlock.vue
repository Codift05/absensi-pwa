<script setup lang="ts">
/**
 * Keadaan memuat: menyebut apa yang sedang diambil, bukan spinner tanpa kabar.
 * Bentuknya meniru susunan kartu di bawahnya agar tata letak tidak meloncat.
 */
withDefaults(defineProps<{ what: string; rows?: number }>(), { rows: 3 })
</script>

<template>
  <div role="status" :aria-label="`Memuat ${what}`">
    <p class="mb-3 text-caption text-text-muted">Memuat {{ what }}…</p>
    <div class="space-y-2.5">
      <div
        v-for="i in rows"
        :key="i"
        class="ds-card animate-pulse p-4"
        style="border-radius:18px"
      >
        <div class="flex items-center gap-3">
          <span class="h-10 w-10 shrink-0 rounded-full bg-canvas" />
          <span class="min-w-0 flex-1 space-y-2">
            <span class="block h-3 w-2/3 rounded-full bg-canvas" />
            <span class="block h-2.5 w-1/3 rounded-full bg-canvas" />
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
