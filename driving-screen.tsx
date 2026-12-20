import { useEffect, useRef, useState } from 'react'
import { Crosshair, Hand, Smartphone, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  enterFullscreen,
  isFullscreen,
  keepScreenAwake,
  lockLandscape,
  type ScreenInfo,
} from '@/hooks/use-screen-orientation'
import { cn } from '@/lib/utils'
import { SteeringWheel } from './steering-wheel'
import type { InputMode } from './use-volante'

interface DrivingScreenProps {
  calibrating: boolean
  calibration: number
  mode: InputMode
  side: 1 | -1
  screen: ScreenInfo
  angle: number
  steering: number
  range: number
  tooFlat: boolean
  onRecalibrate: () => void
  onCycleRange: () => void
  onTouchAngle: (deg: number) => void
  onPedal: (pedal: 'throttle' | 'brake', value: number) => void
  onExit: () => void
}

/**
 * Always renders a landscape stage. When the browser keeps a portrait layout
 * (rotation lock on, or the OS flips the screen while steering hard), the stage
 * is rotated 90° towards the side the phone was turned, so the wheel stays
 * horizontal for the driver.
 */
function LandscapeStage({ screen, side, children }: { screen: ScreenInfo; side: 1 | -1; children: React.ReactNode }) {
  const rotate = !screen.isLandscape && screen.width > 0
  const style: React.CSSProperties = rotate
    ? {
        width: screen.height,
        height: screen.width,
        transform: `translate(-50%, -50%) rotate(${side > 0 ? 90 : -90}deg)`,
        left: '50%',
        top: '50%',
      }
    : { inset: 0 }
  return (
    <div className="fixed overflow-hidden bg-background" style={style}>
      {children}
    </div>
  )
}

function Pedal({
  kind,
  onChange,
}: {
  kind: 'throttle' | 'brake'
  onChange: (pedal: 'throttle' | 'brake', value: number) => void
}) {
  const [pressed, setPressed] = useState(false)
  const pointers = useRef(new Set<number>())
  const set = (next: boolean) => {
    setPressed(next)
    onChange(kind, next ? 1 : 0)
  }
  const isThrottle = kind === 'throttle'
  return (
    <button
      type="button"
      aria-label={isThrottle ? 'Acelerar' : 'Frenar'}
      aria-pressed={pressed}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        pointers.current.add(e.pointerId)
        set(true)
      }}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId)
        if (pointers.current.size === 0) set(false)
      }}
      onPointerCancel={(e) => {
        pointers.current.delete(e.pointerId)
        if (pointers.current.size === 0) set(false)
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        'relative flex h-full w-full touch-none flex-col items-center justify-end gap-2 overflow-hidden rounded-2xl border-2 pb-4 font-display text-sm font-bold tracking-[0.25em] transition-[background-color,transform,border-color] duration-75 select-none motion-reduce:transition-none',
        isThrottle
          ? 'border-accent/50 text-accent'
          : 'border-destructive/50 text-destructive',
        pressed && 'scale-[0.97]',
        pressed && (isThrottle ? 'bg-accent text-accent-foreground' : 'bg-destructive text-destructive-foreground'),
        !pressed && 'bg-card/60',
      )}
    >
      <span className="absolute inset-x-3 top-3 bottom-14 rounded-xl bg-[repeating-linear-gradient(0deg,currentColor_0_3px,transparent_3px_14px)] opacity-20" aria-hidden="true" />
      {isThrottle ? 'ACELERAR' : 'FRENO'}
    </button>
  )
}

function SteeringMeter({ steering }: { steering: number }) {
  const pct = Math.abs(steering) * 50
  return (
    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
      <div
        className="absolute top-0 h-full bg-primary"
        style={steering >= 0 ? { left: '50%', width: `${pct}%` } : { right: '50%', width: `${pct}%` }}
      />
      <div className="absolute top-0 left-1/2 h-full w-0.5 -translate-x-1/2 bg-foreground" />
    </div>
  )
}

export function DrivingScreen(props: DrivingScreenProps) {
  const { calibrating, calibration, mode, side, screen, angle, steering, range, tooFlat } = props
  const [lockFailed, setLockFailed] = useState(false)
  const [tipDismissed, setTipDismissed] = useState(false)

  // Pin landscape and keep the display awake while driving.
  useEffect(() => {
    let cancelled = false
    let wake: { release: () => Promise<void> } | null = null
    void lockLandscape().then((ok) => {
      if (!cancelled) setLockFailed(!ok)
    })
    const awake = () => {
      if (document.visibilityState === 'visible') {
        void keepScreenAwake().then((w) => {
          if (cancelled) void w?.release()
          else wake = w
        })
      }
    }
    awake()
    document.addEventListener('visibilitychange', awake)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', awake)
      void wake?.release()
    }
  }, [])

  // Browsers only allow fullscreen from a touch; use the first one if needed.
  const onFirstTouch = (event: React.PointerEvent) => {
    if (isFullscreen()) return
    // HUD buttons (exit, recalibrate…) act on their own.
    if ((event.target as Element).closest('[data-slot="button"]')) return
    enterFullscreen()
    window.setTimeout(() => {
      void lockLandscape().then((ok) => setLockFailed(!ok))
    }, 250)
  }

  const showTip = lockFailed && mode === 'tilt' && !tipDismissed && !calibrating
  const displayAngle = Math.round(angle)

  return (
    <LandscapeStage screen={screen} side={side}>
      <div
        className="track-bg flex size-full flex-col select-none"
        onPointerUpCapture={onFirstTouch}
        style={{
          paddingLeft: 'max(env(safe-area-inset-left), 0.75rem)',
          paddingRight: 'max(env(safe-area-inset-right), 0.75rem)',
        }}
      >
        {/* HUD */}
        <header className="flex items-center justify-between gap-3 pt-3">
          <Button variant="outline" size="icon" onClick={props.onExit} aria-label="Salir del modo volante">
            <X />
          </Button>
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <div className="flex items-baseline gap-2 font-display">
              <span className="text-xs tracking-[0.3em] text-muted-foreground">
                {displayAngle < 0 ? 'IZQ' : displayAngle > 0 ? 'DER' : 'CENTRO'}
              </span>
              <span className="w-20 text-center text-3xl font-bold tabular-nums">
                {Math.abs(displayAngle)}°
              </span>
            </div>
            <div className="w-full max-w-64">
              <SteeringMeter steering={steering} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={props.onCycleRange} aria-label={`Rango de giro ${range} grados, tocar para cambiar`}>
              <span className="font-display tabular-nums">±{range}°</span>
            </Button>
            <Button variant="outline" size="icon" onClick={props.onRecalibrate} aria-label="Recalibrar centro" disabled={calibrating}>
              <Crosshair />
            </Button>
          </div>
        </header>

        {/* Cockpit */}
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          <div className="h-full max-h-80 w-full max-w-52 justify-self-start">
            <Pedal kind="brake" onChange={props.onPedal} />
          </div>
          <div className="relative">
            <SteeringWheel
              angle={angle}
              range={range}
              interactive={mode === 'touch' && !calibrating}
              onTouchAngle={props.onTouchAngle}
              dimmed={calibrating}
              className="size-[min(62vmin,24rem)]"
            />
            {mode === 'touch' && !calibrating && (
              <p className="pointer-events-none absolute inset-x-0 -bottom-1 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Hand className="size-3.5" aria-hidden="true" />
                Arrastra el volante para girar
              </p>
            )}
          </div>
          <div className="h-full max-h-80 w-full max-w-52 justify-self-end">
            <Pedal kind="throttle" onChange={props.onPedal} />
          </div>
        </div>

        {/* Calibration overlay */}
        {calibrating && (
          <div className="absolute inset-0 grid place-items-center bg-background/55 backdrop-blur-[2px]" role="status" aria-live="polite">
            <div className="flex flex-col items-center gap-4 text-center animate-rise-in">
              <svg viewBox="0 0 100 100" className="size-24 -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" r="42" fill="none" stroke="var(--muted)" strokeWidth="8" />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 42}
                  strokeDashoffset={2 * Math.PI * 42 * (1 - calibration)}
                  className="transition-[stroke-dashoffset] duration-100"
                />
              </svg>
              <div>
                <p className="font-display text-xl font-bold tracking-[0.2em]">CALIBRANDO CENTRO</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {mode === 'tilt' ? 'Mantén el volante recto un instante' : 'Preparando el control táctil'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Holding hint */}
        {!calibrating && mode === 'tilt' && tooFlat && (
          <div className="pointer-events-none absolute inset-x-0 top-20 flex justify-center">
            <p className="flex items-center gap-2 rounded-full border border-primary/50 bg-background/90 px-4 py-2 text-sm animate-rise-in">
              <Smartphone className="size-4 text-primary" aria-hidden="true" />
              Levanta el teléfono frente a ti, como un volante
            </p>
          </div>
        )}

        {/* Rotation-lock tip for browsers that cannot pin landscape */}
        {showTip && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center px-4">
            <div className="flex max-w-md items-center gap-3 rounded-xl border border-border bg-card/95 px-4 py-2.5 text-xs text-muted-foreground animate-rise-in">
              <span>
                Consejo: si la pantalla gira al tomar curvas, activa el bloqueo
                de rotación de tu teléfono. El volante seguirá en horizontal.
              </span>
              <Button variant="ghost" size="xs" onClick={() => setTipDismissed(true)}>
                Entendido
              </Button>
            </div>
          </div>
        )}
      </div>
    </LandscapeStage>
  )
}
