import { useEffect, useRef, useState } from 'react'

export interface ScreenInfo {
  /** The browser layout is wider than tall. */
  isLandscape: boolean
  /** Layout rotation in degrees relative to the natural orientation (0, 90, 180, 270). */
  angle: number
  width: number
  height: number
}

function readScreen(): ScreenInfo {
  const width = window.innerWidth
  const height = window.innerHeight
  let angle = 0
  if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
    angle = window.screen.orientation.angle
  } else {
    const legacy = (window as unknown as { orientation?: number }).orientation
    if (typeof legacy === 'number') angle = (legacy + 360) % 360
  }
  return { isLandscape: width > height, angle, width, height }
}

/**
 * Tracks the ON-SCREEN orientation (how the browser lays the page out).
 * This is not the physical rotation of the phone: with rotation lock on the
 * layout can stay portrait while the phone is held sideways.
 */
export function useScreenOrientation() {
  const [screen, setScreen] = useState<ScreenInfo>({
    isLandscape: false,
    angle: 0,
    width: 0,
    height: 0,
  })
  const screenRef = useRef(screen)

  useEffect(() => {
    const sync = () => {
      const next = readScreen()
      screenRef.current = next
      setScreen(next)
    }
    sync()
    const media = window.matchMedia('(orientation: landscape)')
    media.addEventListener('change', sync)
    window.addEventListener('resize', sync)
    window.addEventListener('orientationchange', sync)
    window.screen?.orientation?.addEventListener?.('change', sync)
    return () => {
      media.removeEventListener('change', sync)
      window.removeEventListener('resize', sync)
      window.removeEventListener('orientationchange', sync)
      window.screen?.orientation?.removeEventListener?.('change', sync)
    }
  }, [])

  return { screen, screenRef }
}

/* ---------- Fullscreen, orientation lock and wake lock helpers ---------- */

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>
}

/** Must be called from a user gesture. Silently ignored where unsupported (iPhone). */
export function enterFullscreen() {
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => void
  }
  if (document.fullscreenElement) return
  // Only phones and tablets: a desktop click should not take over the screen.
  if (!window.matchMedia('(pointer: coarse)').matches) return
  try {
    if (el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined)
    } else {
      el.webkitRequestFullscreen?.()
    }
  } catch {
    /* not supported */
  }
}

export function exitFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined)
}

export function isFullscreen(): boolean {
  return Boolean(document.fullscreenElement)
}

/**
 * Tries to pin the layout to landscape so steering hard does not flip the
 * screen. Resolves to false when the browser does not allow locking
 * (iOS, or Android outside fullscreen).
 */
export async function lockLandscape(): Promise<boolean> {
  const orientation = window.screen?.orientation as LockableOrientation | undefined
  if (!orientation?.lock) return false
  const current = orientation.type?.startsWith('landscape')
    ? orientation.type
    : 'landscape'
  try {
    await orientation.lock(current)
    return true
  } catch {
    return false
  }
}

export function unlockOrientation() {
  try {
    window.screen?.orientation?.unlock?.()
  } catch {
    /* not supported */
  }
}

type WakeLockSentinelLike = { release: () => Promise<void> }

export async function keepScreenAwake(): Promise<WakeLockSentinelLike | null> {
  const nav = navigator as Navigator & {
    wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> }
  }
  try {
    return (await nav.wakeLock?.request('screen')) ?? null
  } catch {
    return null
  }
}
