<script setup lang="ts">
import { CheckCircle2, XCircle, Info } from 'lucide-vue-next'

const { items, dismiss } = useToast()

const TONE = {
  success: { bg: '#A3F752', fg: '#111111', icon: CheckCircle2 },
  error: { bg: '#FFEDD5', fg: '#C2410C', icon: XCircle },
  info: { bg: '#18181B', fg: '#FFFFFF', icon: Info },
} as const
</script>

<template>
  <Teleport to="body">
    <div class="pointer-events-none fixed inset-x-0 top-0 z-[80] flex justify-center px-5 pt-safe">
      <div class="w-full max-w-[430px] space-y-2 pt-3">
        <TransitionGroup
          enter-active-class="transition duration-250 ease-out"
          enter-from-class="opacity-0 -translate-y-2"
          leave-active-class="transition duration-200 ease-in"
          leave-to-class="opacity-0 -translate-y-2"
        >
          <button
            v-for="t in items"
            :key="t.id"
            type="button"
            class="ds-float pointer-events-auto flex w-full items-start gap-2.5 rounded-[18px] px-4 py-3 text-left"
            :style="{ backgroundColor: TONE[t.tone].bg, color: TONE[t.tone].fg }"
            @click="dismiss(t.id)"
          >
            <component :is="TONE[t.tone].icon" :size="18" :stroke-width="2.2" class="mt-0.5 shrink-0" />
            <span class="text-body font-medium">{{ t.message }}</span>
          </button>
        </TransitionGroup>
      </div>
    </div>
  </Teleport>
</template>
