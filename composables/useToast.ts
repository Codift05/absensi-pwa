export interface ToastItem {
  id: number
  message: string
  tone: 'success' | 'error' | 'info'
}

let seq = 0

export function useToast() {
  const items = useState<ToastItem[]>('toast:items', () => [])

  function push(message: string, tone: ToastItem['tone'] = 'info', ms = 3200) {
    const id = ++seq
    items.value = [...items.value, { id, message, tone }]
    if (import.meta.client) {
      setTimeout(() => { items.value = items.value.filter(t => t.id !== id) }, ms)
    }
  }

  return {
    items,
    success: (m: string) => push(m, 'success'),
    error: (m: string) => push(m, 'error'),
    info: (m: string) => push(m, 'info'),
    dismiss: (id: number) => { items.value = items.value.filter(t => t.id !== id) },
  }
}
