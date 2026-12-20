import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ChevronRight, Crosshair, RotateCw, Smartphone } from 'lucide-react'

import { requestMotionAccess } from '@/hooks/use-motion-sensors'
import { enterFullscreen } from '@/hooks/use-screen-orientation'

export const Route = createFileRoute('/')({
  component: Home,
})

const steps = [
  {
    icon: Smartphone,
    title: 'Empieza en vertical',
    text: 'Abre el volante con el teléfono de pie, en posición retrato.',
  },
  {
    icon: RotateCw,
    title: 'Gíralo a horizontal',
    text: 'Los sensores detectan el giro físico del teléfono, no solo la pantalla.',
  },
  {
    icon: Crosshair,
    title: 'Calibración automática',
    text: 'El centro del volante se fija solo y empiezas a conducir a pantalla completa.',
  },
]

function Home() {
  const navigate = useNavigate()

  const selectWheel = () => {
    // Both prompts need this tap: motion permission (iOS) and fullscreen (Android).
    void requestMotionAccess()
    enterFullscreen()
    void navigate({ to: '/volante' })
  }

  return (
    <main className="track-bg min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-content flex-col px-5 pt-[max(env(safe-area-inset-top),1.25rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:px-6">
        <header className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="size-8" />
          <span className="font-display text-sm font-bold tracking-[0.3em]">MODO VOLANTE</span>
        </header>

        <section className="flex flex-1 flex-col justify-center gap-10 py-10 lg:flex-row lg:items-center lg:gap-16">
          <div className="max-w-xl animate-rise-in">
            <p className="font-display text-xs font-semibold tracking-[0.3em] text-primary">
              CONTROLADOR MÓVIL
            </p>
            <h1 className="mt-3 font-display text-5xl leading-[0.95] font-bold text-balance uppercase sm:text-6xl">
              Tu teléfono es el volante
            </h1>
            <p className="mt-5 max-w-md text-lg text-muted-foreground">
              Elige el dispositivo, gira el teléfono y conduce. Sin botones de
              inicio: la orientación se detecta y el centro se calibra solo.
            </p>
          </div>

          <div className="w-full max-w-md animate-rise-in [animation-delay:80ms] lg:ml-auto">
            <p className="mb-3 font-display text-xs font-semibold tracking-[0.3em] text-muted-foreground">
              ELIGE TU DISPOSITIVO
            </p>
            <button
              type="button"
              onClick={selectWheel}
              className="group relative w-full overflow-hidden rounded-2xl border-2 border-primary/60 bg-card p-5 text-left transition-[border-color,transform] duration-150 outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/60 active:scale-[0.98] motion-reduce:transition-none"
            >
              <div className="kerb absolute inset-x-0 top-0 h-1.5" aria-hidden="true" />
              <div className="flex items-center gap-5">
                <svg viewBox="-200 -200 400 400" className="size-24 shrink-0 transition-transform duration-500 group-hover:rotate-[24deg] motion-reduce:transition-none" aria-hidden="true">
                  <circle r="165" fill="none" stroke="currentColor" strokeWidth="40" />
                  <path d="M -150 -6 H -48 L 0 46 L 48 -6 H 150 M 0 46 V 150" fill="none" stroke="currentColor" strokeWidth="44" strokeLinejoin="round" />
                  <rect x="-12" y="-195" width="24" height="56" rx="6" fill="var(--primary)" />
                </svg>
                <div className="min-w-0 flex-1">
                  <span className="font-display text-3xl font-bold tracking-wide">VOLANTE</span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    Gira el teléfono para dirigir. Pedales táctiles de
                    acelerador y freno.
                  </span>
                </div>
                <ChevronRight className="size-7 shrink-0 text-primary transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </div>
            </button>
            <p className="mt-3 text-xs text-muted-foreground">
              Funciona mejor en el navegador de tu teléfono. En iPhone se te
              pedirá permiso para usar los sensores de movimiento.
            </p>
          </div>
        </section>

        <ol className="grid gap-3 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-3 rounded-xl border border-border bg-card/60 p-4">
              <step.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-display text-sm font-semibold tracking-wide">
                  <span className="text-muted-foreground tabular-nums">0{i + 1} · </span>
                  {step.title}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </main>
  )
}
