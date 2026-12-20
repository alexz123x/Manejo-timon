import { Link } from '@tanstack/react-router'
import { ArrowLeft, Hand, RotateCcw, Smartphone, TriangleAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { SensorStatus } from '@/hooks/use-motion-sensors'
import { cn } from '@/lib/utils'

function PhoneGlyph({ animate }: { animate: boolean }) {
  return (
    <div className="relative grid size-56 place-items-center landscape:size-44">
      {/* Turn path */}
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full text-primary" aria-hidden="true">
        <path
          d="M 100 18 A 82 82 0 0 0 18 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeDasharray="2 10"
          strokeLinecap="round"
        />
        <path d="M 10 86 L 18 104 L 30 88" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div
        className={cn(
          'relative flex h-36 w-20 flex-col items-center justify-between rounded-[1.4rem] border-[5px] border-foreground/90 bg-card px-2 py-2.5 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.7)] landscape:h-28 landscape:w-16',
          animate && 'animate-phone-turn',
        )}
      >
        <span className="h-1 w-6 rounded-full bg-foreground/30" />
        <svg viewBox="-20 -20 40 40" className="size-9 text-primary" aria-hidden="true">
          <circle r="14" fill="none" stroke="currentColor" strokeWidth="4" />
          <path d="M -14 1 H -4 L 0 6 L 4 1 H 14 M 0 6 V 14" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
        </svg>
        <span className="h-1 w-8 rounded-full bg-foreground/30" />
      </div>
    </div>
  )
}

function TopBar() {
  return (
    <div className="flex w-full items-center justify-between px-4 pt-[max(env(safe-area-inset-top),1rem)] sm:px-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
        <Link to="/">
          <ArrowLeft />
          Dispositivos
        </Link>
      </Button>
      <span className="font-display text-xs font-semibold tracking-[0.3em] text-muted-foreground">
        VOLANTE
      </span>
    </div>
  )
}

interface SensorHelpProps {
  status: SensorStatus
  onRequestAccess: () => void
  onTouchMode: () => void
}

function SensorHelp({ status, onRequestAccess, onTouchMode }: SensorHelpProps) {
  if (status === 'active' || status === 'pending') return null

  if (status === 'needs-permission') {
    return (
      <div className="w-full max-w-sm rounded-xl border border-primary/40 bg-primary/10 p-4 text-left animate-rise-in">
        <p className="text-sm text-foreground">
          Tu navegador necesita permiso para leer los sensores de movimiento.
          Tócalo una vez y el resto será automático.
        </p>
        <Button className="mt-3 w-full" size="lg" onClick={onRequestAccess}>
          <Smartphone />
          Activar sensores de movimiento
        </Button>
      </div>
    )
  }

  const denied = status === 'denied'
  return (
    <div className="w-full max-w-sm rounded-xl border border-border bg-card/80 p-4 text-left animate-rise-in">
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-foreground">
            {denied
              ? 'El acceso a los sensores está bloqueado'
              : 'No podemos detectar la orientación de este dispositivo'}
          </p>
          <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
            <li>Gira el teléfono a mano hasta ponerlo en horizontal.</li>
            <li>
              Si la pantalla no gira, desactiva el bloqueo de rotación en el
              centro de control de tu teléfono.
            </li>
            {denied && (
              <li>
                Para girar inclinando el teléfono, recarga la página y acepta
                el aviso de “Movimiento y orientación”.
              </li>
            )}
          </ol>
          <p className="text-muted-foreground">
            Sin sensores, el volante se controla arrastrándolo con el dedo.
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {denied && (
          <Button variant="outline" className="flex-1" onClick={onRequestAccess}>
            <RotateCcw />
            Reintentar
          </Button>
        )}
        <Button variant="secondary" className="flex-1" onClick={onTouchMode}>
          <Hand />
          Usar control táctil
        </Button>
      </div>
    </div>
  )
}

interface RotatePromptProps extends SensorHelpProps {
  rotationDeg: number
}

/** Portrait start screen: asks the driver to turn the phone to landscape. */
export function RotatePrompt({ rotationDeg, status, onRequestAccess, onTouchMode }: RotatePromptProps) {
  const progress = Math.min(1, rotationDeg / 90)
  const live = status === 'active'
  return (
    <main className="track-bg flex min-h-dvh flex-col items-center">
      <TopBar />
      <div className="flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] text-center animate-rise-in landscape:max-w-3xl landscape:flex-row landscape:gap-10 landscape:text-left">
        <PhoneGlyph animate={rotationDeg < 12} />
        <div className="flex flex-col items-center gap-5 landscape:items-start">
          <p className="font-display text-xs font-semibold tracking-[0.3em] text-primary">
            PASO 1 · INICIO EN VERTICAL
          </p>
          <h1 className="font-display text-3xl leading-[1.05] font-bold text-balance uppercase sm:text-4xl">
            Gira tu teléfono a posición horizontal para comenzar
          </h1>
          <p className="max-w-xs text-sm text-muted-foreground">
            Sujétalo con las dos manos frente a ti, como un volante. Al llegar a
            horizontal, el volante se calibra y arranca solo.
          </p>

          <div className="w-full max-w-xs" aria-live="polite">
            <div className="mb-1.5 flex justify-between font-display text-xs tracking-widest text-muted-foreground">
              <span>{live ? 'GIRO DETECTADO' : 'ESPERANDO GIRO'}</span>
              <span className="tabular-nums text-foreground">{live ? `${rotationDeg}° / 90°` : '—'}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-150 motion-reduce:transition-none"
                style={{ width: `${(live ? progress : 0) * 100}%` }}
              />
            </div>
          </div>

          <SensorHelp status={status} onRequestAccess={onRequestAccess} onTouchMode={onTouchMode} />
        </div>
      </div>
      <div className="kerb h-2 w-full opacity-80" aria-hidden="true" />
    </main>
  )
}

/** Shown when the phone is already sideways: the wheel must start in portrait. */
export function PortraitRequired({ status, onRequestAccess, onTouchMode }: SensorHelpProps) {
  const noSensors = status === 'unavailable' || status === 'denied'
  return (
    <main className="track-bg flex min-h-dvh flex-col items-center">
      <TopBar />
      <div className="flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-6 pb-6 text-center animate-rise-in landscape:flex-row landscape:gap-10 landscape:text-left">
        <div className="grid size-40 place-items-center">
          <div className="flex h-36 w-20 items-center justify-center rounded-[1.4rem] border-[5px] border-foreground/90 bg-card">
            <span className="font-display text-2xl font-bold text-primary">↑</span>
          </div>
        </div>
        <div className="flex flex-col items-center gap-4 landscape:items-start">
          <p className="font-display text-xs font-semibold tracking-[0.3em] text-primary">
            ANTES DE EMPEZAR
          </p>
          <h1 className="font-display text-3xl leading-[1.05] font-bold uppercase text-balance">
            Coloca tu teléfono en vertical
          </h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            El volante siempre arranca en posición vertical. En cuanto lo
            pongas de pie, te indicaremos cuándo girarlo.
          </p>
          {noSensors && (
            <SensorHelp status={status} onRequestAccess={onRequestAccess} onTouchMode={onTouchMode} />
          )}
        </div>
      </div>
    </main>
  )
}

export function CheckingSensors() {
  return (
    <main className="track-bg grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-3 text-muted-foreground" role="status">
        <span className="size-8 animate-spin rounded-full border-2 border-muted border-t-primary motion-reduce:animate-none" />
        <span className="font-display text-xs tracking-[0.3em]">DETECTANDO SENSORES</span>
      </div>
    </main>
  )
}
