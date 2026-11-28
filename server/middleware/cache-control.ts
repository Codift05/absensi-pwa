/**
 * Kebijakan penyimpanan respons.
 *
 * Seluruh endpoint API membawa data pribadi beswan (poin, riwayat, izin),
 * sehingga tidak boleh disimpan oleh browser, proxy, maupun CDN. Kesegaran
 * datanya diurus di lapisan aplikasi, bukan oleh cache perantara.
 */
export default defineEventHandler((event) => {
  if (event.path?.startsWith('/api/')) {
    setHeader(event, 'cache-control', 'private, no-store')
    setHeader(event, 'vary', 'cookie')
  }
})
