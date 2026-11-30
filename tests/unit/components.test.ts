// @vitest-environment happy-dom
import { mount } from '@vue/test-utils'
import { Calendar } from 'lucide-vue-next'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, onMounted, onUnmounted, ref, resolveComponent, watch } from 'vue'
import BottomSheet from '~/components/ui/BottomSheet.vue'
import EmptyState from '~/components/ui/EmptyState.vue'
import ErrorState from '~/components/ui/ErrorState.vue'
import MetricTile from '~/components/ui/MetricTile.vue'
import SegmentedFilter from '~/components/ui/SegmentedFilter.vue'
import StatusBadge from '~/components/ui/StatusBadge.vue'

beforeAll(() => {
  Object.assign(globalThis, {
    computed,
    ref,
    watch,
    onMounted,
    onUnmounted,
    resolveComponent,
  })
})

afterEach(() => {
  document.documentElement.classList.remove('ds-scroll-locked')
  document.body.innerHTML = ''
})

describe('UI Components', () => {
  it('StatusBadge menampilkan label status kapitalisasi dan persentase opsional', () => {
    const w1 = mount(StatusBadge, { props: { status: 'HIJAU', percent: 82.5 } })
    expect(w1.text()).toContain('Hijau')
    expect(w1.text()).toContain('82,5%')

    const w2 = mount(StatusBadge, { props: { status: 'MERAH' } })
    expect(w2.text()).toBe('Merah')
  })

  it('SegmentedFilter menandai opsi aktif dan memancarkan update:modelValue saat diklik', async () => {
    const wrapper = mount(SegmentedFilter, {
      props: {
        modelValue: 'ALL',
        options: [
          { value: 'ALL', label: 'Semua' },
          { value: 'HADIR', label: 'Hadir' },
          { value: 'ALFA', label: 'Alfa' },
        ],
      },
    })

    const buttons = wrapper.findAll('button')
    expect(buttons).toHaveLength(3)
    expect(buttons[0]!.classes()).toContain('bg-ink')

    await buttons[1]!.trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([['HADIR']])
  })

  it('MetricTile merender label, nilai, satuan rapat vs berjarak, dan NuxtLink jika ada prop to', () => {
    const NuxtLinkStub = defineComponent({
      props: { to: { type: String, default: '' } },
      setup(props, { slots }) {
        return () => h('a', { href: props.to }, slots.default?.())
      },
    })

    const tight = mount(MetricTile, {
      props: { icon: Calendar, label: 'Keaktifan', value: 85, unit: '%' },
    })
    expect(tight.find('.ds-unit-tight').text()).toBe('%')

    const spaced = mount(MetricTile, {
      props: { icon: Calendar, label: 'Kuota Izin', value: 2, unit: '/ 8', to: '/izin' },
      global: {
        stubs: { NuxtLink: NuxtLinkStub },
        mocks: { resolveComponent: () => NuxtLinkStub },
      },
    })
    expect(spaced.find('.ds-unit').text()).toBe('/ 8')
    expect(spaced.find('a').attributes('href')).toBe('/izin')
  })

  it('BottomSheet membuka dialog ke body, mengunci scroll, dan memancarkan close', async () => {
    const wrapper = mount(BottomSheet, {
      props: { open: false, title: 'Konfirmasi' },
      slots: { default: '<p>Isi sheet</p>' },
      attachTo: document.body,
    })

    expect(document.body.querySelector('[role="dialog"]')).toBeNull()

    await wrapper.setProps({ open: true })
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull()
    expect(document.documentElement.classList.contains('ds-scroll-locked')).toBe(true)

    const closeBtn = document.body.querySelector('button[aria-label="Tutup"]') as HTMLButtonElement
    closeBtn.click()
    expect(wrapper.emitted('close')).toHaveLength(1)

    wrapper.unmount()
    expect(document.documentElement.classList.contains('ds-scroll-locked')).toBe(false)
  })

  it('EmptyState memilih ilustrasi default, radar, atau ikon fallback saat none', () => {
    const def = mount(EmptyState, { props: { title: 'Belum ada data', description: 'Coba lagi nanti' } })
    expect(def.find('img').attributes('src')).toBe('/illustrations/empty-state.webp')

    const radar = mount(EmptyState, { props: { title: 'Bersih', illustration: 'radar' } })
    expect(radar.find('img').attributes('src')).toBe('/illustrations/empty-radar-clean.webp')

    const none = mount(EmptyState, { props: { title: 'Kosong', illustration: 'none' } })
    expect(none.find('img').exists()).toBe(false)
  })

  it('ErrorState menampilkan pesan error / offline dan memancarkan retry', async () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true })
    const w = mount(ErrorState, {
      props: { error: { statusMessage: 'Timeout' }, what: 'riwayat presensi' },
    })
    expect(w.text()).toContain('riwayat presensi')
    expect(w.text()).toContain('Timeout')

    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)

    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false })
    window.dispatchEvent(new Event('offline'))
    await vi.waitFor(() => {
      expect(w.text()).toContain('tidak terhubung internet')
    })
  })
})
