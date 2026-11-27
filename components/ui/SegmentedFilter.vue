<script setup lang="ts">
/** Filter kapsul horizontal yang dapat digeser (Semua, Hadir, Izin, Alfa). */
defineProps<{ options: { value: string; label: string }[]; modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [string] }>()
</script>

<template>
  <div class="-mx-5 overflow-x-auto no-scrollbar px-5">
    <div class="inline-flex min-w-full rounded-full bg-surface p-1">
      <button
        v-for="opt in options"
        :key="opt.value"
        type="button"
        class="ds-tap inline-flex min-h-[38px] flex-1 items-center justify-center rounded-full px-3.5 text-caption font-semibold whitespace-nowrap transition-colors duration-150"
        :class="modelValue === opt.value
          ? 'bg-ink text-white'
          : 'text-text-muted hover:text-ink'"
        @click="emit('update:modelValue', opt.value)"
      >
        {{ opt.label }}
      </button>
    </div>
  </div>
</template>
