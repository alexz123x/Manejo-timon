import { useRef } from 'react'

import { wrapDeg } from '@/lib/orientation'
import { cn } from '@/lib/utils'

interface SteeringWheelProps {
  /** Visual rotation in degrees; positive turns clockwise (right). */
  angle: number
  /** Enables drag-to-steer when tilt sensors are not available. */
  interactive?: boolean
  /** Limit for drag-to-steer, in degrees each way. */
  range?: number
  onTouchAngle?: (deg: number) => void
  dimmed?: boolean
  className?: string
}

export function SteeringWheel({
  angle,
  interactive = false,
  range = 90,
  onTouchAngle,
  dimmed = false,
  className,
}: SteeringWheelProps) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; last: number; value: number } | null>(null)
  const release = useRef(0)

  const pointerAngle = (event: React.PointerEvent) => {
    const rect = ref.current!.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    return (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI
  }

  const onPointerDown = (event: React.PointerEvent) => {
    if (!interactive || drag.current) return
    cancelAnimationFrame(release.current)
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, last: pointerAngle(event), value: angle }
  }

  const onPointerMove = (event: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const current = pointerAngle(event)
    d.value = Math.max(-range, Math.min(range, d.value + wrapDeg(current - d.last)))
    d.last = current
    onTouchAngle?.(d.value)
  }

  const onPointerUp = (event: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    drag.current = null
    // Self-centering, like a real wheel letting go.
    const from = d.value
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 260)
      const eased = 1 - Math.pow(1 - t, 3)
      onTouchAngle?.(from * (1 - eased))
      if (t < 1) release.current = requestAnimationFrame(step)
    }
    release.current = requestAnimationFrame(step)
  }

  return (
    <div
      ref={ref}
      role={interactive ? 'slider' : 'img'}
      aria-label={interactive ? 'Volante: arrastra para girar' : `Volante girado ${Math.round(angle)} grados`}
      aria-valuemin={interactive ? -range : undefined}
      aria-valuemax={interactive ? range : undefined}
      aria-valuenow={interactive ? Math.round(angle) : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className={cn(
        'relative aspect-square select-none transition-opacity duration-300',
        interactive && 'cursor-grab touch-none active:cursor-grabbing',
        dimmed && 'opacity-40',
        className,
      )}
    >
      <svg
        viewBox="-200 -200 400 400"
        className="size-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.55)]"
        style={{ transform: `rotate(${angle}deg)`, willChange: 'transform' }}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="vw-grip" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="oklch(0.34 0.012 255)" />
            <stop offset="100%" stopColor="oklch(0.2 0.01 255)" />
          </radialGradient>
          <linearGradient id="vw-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.42 0.012 255)" />
            <stop offset="100%" stopColor="oklch(0.24 0.012 255)" />
          </linearGradient>
        </defs>

        {/* Rim */}
        <circle r="168" fill="none" stroke="url(#vw-grip)" strokeWidth="38" />
        <circle r="168" fill="none" stroke="oklch(1 0 0 / 0.06)" strokeWidth="38" strokeDasharray="2 9" />
        <circle r="187" fill="none" stroke="oklch(1 0 0 / 0.12)" strokeWidth="1.5" />
        <circle r="149" fill="none" stroke="oklch(0 0 0 / 0.4)" strokeWidth="1.5" />

        {/* Thumb grips at 9 and 3 o'clock */}
        <path d="M -186 -34 A 190 190 0 0 0 -186 34" fill="none" stroke="var(--primary)" strokeWidth="10" strokeLinecap="round" opacity="0.85" />
        <path d="M 186 -34 A 190 190 0 0 1 186 34" fill="none" stroke="var(--primary)" strokeWidth="10" strokeLinecap="round" opacity="0.85" />

        {/* Centre marker */}
        <rect x="-9" y="-189" width="18" height="40" rx="4" fill="var(--primary)" />

        {/* Spokes */}
        <path
          d="M -150 -14 L -58 -26 Q -46 -28 -44 -14 L -44 18 Q -46 30 -58 28 L -150 20 Z"
          fill="url(#vw-metal)"
        />
        <path
          d="M 150 -14 L 58 -26 Q 46 -28 44 -14 L 44 18 Q 46 30 58 28 L 150 20 Z"
          fill="url(#vw-metal)"
        />
        <path d="M -26 40 L -20 150 L 20 150 L 26 40 Z" fill="url(#vw-metal)" />

        {/* Hub */}
        <circle r="62" fill="url(#vw-metal)" stroke="oklch(1 0 0 / 0.08)" strokeWidth="2" />
        <circle r="44" fill="oklch(0.17 0.012 255)" />
        <path
          d="M -18 -14 L 0 16 L 18 -14"
          fill="none"
          stroke="var(--foreground)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}
