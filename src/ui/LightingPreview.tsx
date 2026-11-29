import { useEffect, useRef } from 'react'
import type { DayPart } from '../story/daylight'

export type LightingMode = DayPart | 'auto'

const options: { value: LightingMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
  { value: 'night', label: 'Night' },
]

export default function LightingPreview({ mode, select }: { mode: LightingMode; select: (mode: LightingMode) => void }) {
  const menu = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)

  function close() {
    if (menu.current) menu.current.open = false
    trigger.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (menu.current?.open && event.target instanceof Node && !menu.current.contains(event.target)) {
        menu.current.open = false
      }
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])

  return <details className="lighting-preview" ref={menu} onKeyDown={event => {
    if (event.key === 'Escape' && menu.current?.open) close()
  }}>
    <summary ref={trigger}>Lighting <span className="chevron" aria-hidden="true"/></summary>
    <div className="lighting-choices" role="group" aria-label="Lighting presets">
      {options.map(({value,label}) => <button key={value} type="button" aria-pressed={value === mode} onClick={() => {
        select(value)
        close()
      }}>{label}</button>)}
    </div>
  </details>
}
