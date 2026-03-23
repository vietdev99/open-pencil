import { tv } from 'tailwind-variants'

export const popover = tv({
  slots: {
    content: 'z-[100] rounded-lg border border-border bg-panel shadow-xl',
    header: '',
    body: '',
    footer: ''
  }
})
