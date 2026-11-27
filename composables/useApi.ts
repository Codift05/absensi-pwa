/**
 * Pembungkus $fetch yang aman dipakai saat server-side rendering:
 * di server, cookie HttpOnly dari permintaan asli ikut diteruskan.
 */
export function useApi() {
  return import.meta.server ? useRequestFetch() : $fetch
}
