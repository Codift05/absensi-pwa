import { directionFor, useTabTransition } from '~/composables/useTabTransition'

/** Tetapkan arah geser sebelum komponen halaman ditukar. */
export default defineNuxtRouteMiddleware((to, from) => {
  useTabTransition().value = directionFor(to.path, from.path)
})
