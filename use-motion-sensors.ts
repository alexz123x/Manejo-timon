import { useCallback, useEffect, useRef, useState } from 'react'

import { normalize, upFromEuler, type Vec3 } from '@/lib/orientation'

/**
 * pending          – listening, no reading yet
 * active           – physical orientation readings are flowing
 * needs-permission – iOS: motion access must be granted from a tap
 * denied           – the user refused motion access
 * unavailable      – the device or browser exposes no usable sensor
 */
export type SensorStatus =
  | 'pending'
  | 'active'
  | 'needs-permission'
  | 'denied'
  | 'unavailable'

type PermissionResult = 'granted' | 'denied' | 'not-required'

type PermissionCapable = {
  requestPermission?: () => Promise<'granted' | 'denied'>
}

/** Remembered across client-side navigations (home → /volante). */
let permissionState: 'unknown' | 'granted' | 'denied' = 'unknown'
/** Hooks to notify when a prompt opened elsewhere (e.g. the home tap) resolves. */
const permissionListeners = new Set<() => void>()

function permissionApi(): PermissionCapable['requestPermission'] | undefined {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    return undefined
  }
  const api = (window.DeviceOrientationEvent as unknown as PermissionCapable)
    .requestPermission
  return typeof api === 'function' ? api : undefined
}

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

/**
 * Asks for motion-sensor access where the browser requires it (iOS Safari).
 * MUST be called synchronously from a user gesture handler (tap / click):
 * the native prompt is only allowed with transient user activation.
 */
export function requestMotionAccess(): Promise<PermissionResult> {
  const api = permissionApi()
  if (!api) return Promise.resolve('not-required')
  const orientation = api.call(window.DeviceOrientationEvent)
  // Motion access is only a fallback, but ask in the same gesture.
  const motionApi = (
    'DeviceMotionEvent' in window
      ? (window.DeviceMotionEvent as unknown as PermissionCapable)
          .requestPermission
      : undefined
  )?.call(window.DeviceMotionEvent)
  motionApi?.catch(() => undefined)
  return orientation
    .then((result) => {
      permissionState = result
      permissionListeners.forEach((notify) => notify())
      return result
    })
    .catch(() => 'denied' as const)
}

/** How long to wait for a first reading before deciding sensors are missing. */
const DETECTION_TIMEOUT_MS = 1600
/** Exponential smoothing factor applied to each reading (0..1, higher = snappier). */
const SMOOTHING = 0.35

/**
 * Subscribes to the physical orientation sensors and keeps the smoothed
 * "up" vector (device frame) in a ref, so 60 Hz readings never re-render.
 */
export function useMotionSensors() {
  const upRef = useRef<Vec3 | null>(null)
  const [status, setStatus] = useState<SensorStatus>('pending')
  const statusRef = useRef<SensorStatus>('pending')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const notify = () => {
      if (permissionState === 'denied') {
        statusRef.current = 'denied'
        setStatus('denied')
      } else {
        setAttempt((n) => n + 1)
      }
    }
    permissionListeners.add(notify)
    return () => {
      permissionListeners.delete(notify)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const update = (next: SensorStatus) => {
      if (statusRef.current === next) return
      statusRef.current = next
      setStatus(next)
    }

    if (!('DeviceOrientationEvent' in window) && !('DeviceMotionEvent' in window)) {
      update('unavailable')
      return
    }

    let orientationWorks = false
    const gravitySign = isIOS() ? -1 : 1

    const push = (raw: Vec3) => {
      const prev = upRef.current
      upRef.current = prev
        ? normalize({
            x: prev.x + (raw.x - prev.x) * SMOOTHING,
            y: prev.y + (raw.y - prev.y) * SMOOTHING,
            z: prev.z + (raw.z - prev.z) * SMOOTHING,
          })
        : raw
      update('active')
    }

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta == null || event.gamma == null) return
      orientationWorks = true
      push(upFromEuler(event.beta, event.gamma))
    }

    // Fallback for browsers that fire devicemotion but no usable deviceorientation.
    const onMotion = (event: DeviceMotionEvent) => {
      if (orientationWorks) return
      const g = event.accelerationIncludingGravity
      if (!g || g.x == null || g.y == null || g.z == null) return
      const length = Math.hypot(g.x, g.y, g.z)
      if (length < 2) return
      push(
        normalize({
          x: (gravitySign * g.x) / length,
          y: (gravitySign * g.y) / length,
          z: (gravitySign * g.z) / length,
        }),
      )
    }

    window.addEventListener('deviceorientation', onOrientation)
    window.addEventListener('devicemotion', onMotion)

    const timer = window.setTimeout(() => {
      if (statusRef.current === 'active') return
      if (permissionApi()) {
        update(permissionState === 'denied' ? 'denied' : 'needs-permission')
      } else {
        update('unavailable')
      }
    }, DETECTION_TIMEOUT_MS)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('deviceorientation', onOrientation)
      window.removeEventListener('devicemotion', onMotion)
    }
  }, [attempt])

  /** Call from a tap handler to show the iOS permission prompt. */
  const requestAccess = useCallback(() => {
    void requestMotionAccess().then((result) => {
      if (result === 'not-required') setAttempt((n) => n + 1)
      // 'granted' / 'denied' are handled by the permission listener above.
    })
  }, [])

  return { upRef, status, statusRef, requestAccess }
}
