import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, unref, watch } from 'vue'
import { generateTotp } from '~~/server/utils/totp'
import { useTotp } from '~/composables/useTotp'

const TEST_SECRET = '0123456789abcdef0123456789abcdef01234567'
const ALT_SECRET = 'fedcba9876543210fedcba9876543210fedcba98'

describe('useTotp composable (Web Crypto parity dengan server)', () => {
  const unmountedHooks: Array<() => void> = []

  beforeEach(() => {
    vi.useFakeTimers()
    Object.assign(globalThis, {
      ref,
      unref,
      watch,
      onUnmounted: (fn: () => void) => {
        unmountedHooks.push(fn)
      },
    })
  })

  afterEach(() => {
    while (unmountedHooks.length > 0) {
      unmountedHooks.pop()?.()
    }
    vi.useRealTimers()
  })

  it('menghasilkan token TOTP 8 digit yang identik dengan server (generateTotp)', async () => {
    const fixedMs = 1_700_000_005_000
    vi.setSystemTime(fixedMs)

    const secret = ref<string | undefined>(TEST_SECRET)
    const { token, remaining, progress, start, stop } = useTotp({ secret })

    start()
    await vi.waitFor(() => {
      expect(token.value).toBe(generateTotp(TEST_SECRET, fixedMs))
    })

    expect(remaining.value).toBe(15)
    expect(progress.value).toBeCloseTo(0.75, 2)

    stop()
  })

  it('memperhitungkan skewMs (selisih jam server vs klien) dan rotasi 20 detik', async () => {
    const clientMs = 1_700_000_000_000
    const skew = 20_000 // jam server lebih cepat 1 periode
    vi.setSystemTime(clientMs)

    const secret = ref<string | undefined>(TEST_SECRET)
    const skewMs = ref(skew)
    const { token, start, stop } = useTotp({ secret, skewMs })

    start()
    await vi.waitFor(() => {
      expect(token.value).toBe(generateTotp(TEST_SECRET, clientMs + skew))
    })

    await vi.advanceTimersByTimeAsync(20_000)
    await vi.waitFor(() => {
      expect(token.value).toBe(generateTotp(TEST_SECRET, clientMs + skew + 20_000))
    })

    // Perubahan secret mereset CryptoKey dan menghasilkan token baru
    secret.value = ALT_SECRET
    await vi.waitFor(() => {
      expect(token.value).toBe(generateTotp(ALT_SECRET, clientMs + skew + 20_000))
    })

    stop()
  })
})
