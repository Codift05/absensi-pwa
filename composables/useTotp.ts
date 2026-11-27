/* ===========================================================================
   TOTP SISI KLIEN (Web Crypto) - Zero-Query QR Generation
   Pergantian kode QR setiap 20 detik dihitung mandiri di browser panitia,
   tanpa satu pun panggilan ke server (PRD Bagian 3 poin 4).
   =========================================================================== */

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(hex.substr(i * 2, 2), 16)
  return out
}

export function useTotp(opts: {
  secret: Ref<string | undefined> | ComputedRef<string | undefined>
  period?: number
  digits?: number
  /** Selisih jam server dikurangi jam klien, dalam milidetik. */
  skewMs?: Ref<number>
}) {
  const period = opts.period ?? 20
  const digits = opts.digits ?? 8

  const token = ref('')
  const remaining = ref(period)
  const progress = ref(1)

  let key: CryptoKey | null = null
  let timer: ReturnType<typeof setInterval> | undefined
  let lastCounter = -1

  async function ensureKey() {
    const s = unref(opts.secret)
    if (!s) return null
    if (!key) {
      key = await crypto.subtle.importKey(
        'raw',
        hexToBytes(s) as unknown as BufferSource,
        { name: 'HMAC', hash: 'SHA-1' },
        false,
        ['sign'],
      )
    }
    return key
  }

  async function compute(counter: number): Promise<string> {
    const k = await ensureKey()
    if (!k) return ''

    const buf = new ArrayBuffer(8)
    new DataView(buf).setBigUint64(0, BigInt(counter))
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, buf))

    const offset = sig[sig.length - 1]! & 0x0f
    const code
      = ((sig[offset]! & 0x7f) << 24)
      | ((sig[offset + 1]! & 0xff) << 16)
      | ((sig[offset + 2]! & 0xff) << 8)
      | (sig[offset + 3]! & 0xff)

    return String(code % 10 ** digits).padStart(digits, '0')
  }

  function nowMs(): number {
    return Date.now() + (opts.skewMs?.value ?? 0)
  }

  async function tick() {
    const ms = nowMs()
    const counter = Math.floor(ms / 1000 / period)
    const elapsed = (ms / 1000) % period

    remaining.value = Math.max(0, Math.ceil(period - elapsed))
    progress.value = Math.max(0, Math.min(1, 1 - elapsed / period))

    if (counter !== lastCounter) {
      lastCounter = counter
      token.value = await compute(counter)
    }
  }

  function start() {
    stop()
    tick()
    timer = setInterval(tick, 250)
  }

  function stop() {
    if (timer) clearInterval(timer)
    timer = undefined
  }

  watch(() => unref(opts.secret), () => {
    key = null
    lastCounter = -1
    if (timer) tick()
  })

  onUnmounted(stop)

  return { token, remaining, progress, start, stop }
}
