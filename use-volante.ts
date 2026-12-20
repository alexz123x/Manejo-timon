import { useCallback, useEffect, useRef, useState } from 'react'

import {
  circularMeanDeg,
  classifyOrientation,
  maxSpreadDeg,
  rollFromUp,
  screenPlaneStrength,
  steeringFromRoll,
  MIN_PLANE_STRENGTH,
  type PhysicalOrientation,
} from '@/lib/orientation'
import { useMotionSensors } from '@/hooks/use-motion-sensors'
import { useScreenOrientation } from '@/hooks/use-screen-orientation'

export type Phase =
  | 'checking' // waiting for the first sensor reading
  | 'need-portrait' // the phone started sideways: ask for portrait first
  | 'rotate' // portrait start screen: "turn your phone to landscape"
  | 'calibrating' // landscape reached: measuring the wheel centre
  | 'driving' // full-screen wheel

export type InputMode = 'tilt' | 'touch'

export interface VolanteInput {
  /** Normalised steering, -1 (full left) … 1 (full right). */
  steering: number
  /** Steering angle in degrees relative to the calibrated centre. */
  angle: number
  throttle: number
  brake: number
}

/** Time an orientation must be held before the flow advances. */
const PORTRAIT_HOLD_MS = 300
const LANDSCAPE_HOLD_MS = 350
/** Calibration: window that must stay steady, its tolerance and a hard timeout. */
const CALIBRATION_WINDOW_MS = 650
const CALIBRATION_TOLERANCE_DEG = 4
const CALIBRATION_TIMEOUT_MS = 2600
const DEADZONE_DEG = 1.5

export const STEERING_RANGES = [60, 90, 135] as const

export function useVolante() {
  const sensors = useMotionSensors()
  const { screen, screenRef } = useScreenOrientation()

  const [phase, setPhaseState] = useState<Phase>('checking')
  const phaseRef = useRef<Phase>('checking')
  const [mode, setMode] = useState<InputMode>('tilt')
  const modeRef = useRef<InputMode>('tilt')
  /** +1: top edge to the left (rotated counter-clockwise), -1: to the right. */
  const [side, setSide] = useState<1 | -1>(1)
  const [rotationDeg, setRotationDeg] = useState(0)
  const [calibration, setCalibration] = useState(0)
  const [angle, setAngle] = useState(0)
  const [tooFlat, setTooFlat] = useState(false)
  const [rangeIndex, setRangeIndex] = useState(1)
  const rangeRef = useRef<number>(STEERING_RANGES[1])

  const centreRef = useRef(0)
  const holdSinceRef = useRef(0)
  const calStartRef = useRef(0)
  const samplesRef = useRef<{ t: number; roll: number }[]>([])
  const touchAngleRef = useRef(0)
  const pedalsRef = useRef({ throttle: 0, brake: 0 })
  const sideRef = useRef<1 | -1>(1)

  const setPhase = useCallback((next: Phase) => {
    phaseRef.current = next
    holdSinceRef.current = 0
    setPhaseState(next)
  }, [])

  const startCalibration = useCallback(
    (nextSide: 1 | -1, nextMode: InputMode) => {
      modeRef.current = nextMode
      setMode(nextMode)
      sideRef.current = nextSide
      setSide(nextSide)
      samplesRef.current = []
      calStartRef.current = performance.now()
      setCalibration(0)
      setPhase('calibrating')
    },
    [setPhase],
  )

  /** Manual entry when the device cannot report its orientation at all. */
  const startWithoutSensors = useCallback(() => {
    const s = screenRef.current
    startCalibration(s.angle === 270 ? -1 : 1, 'touch')
  }, [screenRef, startCalibration])

  const recalibrate = useCallback(() => {
    if (phaseRef.current !== 'driving') return
    startCalibration(sideRef.current, modeRef.current)
  }, [startCalibration])

  const cycleRange = useCallback(() => {
    setRangeIndex((i) => {
      const next = (i + 1) % STEERING_RANGES.length
      rangeRef.current = STEERING_RANGES[next]
      return next
    })
  }, [])

  const setTouchAngle = useCallback((deg: number) => {
    touchAngleRef.current = deg
  }, [])

  const setPedal = useCallback((pedal: 'throttle' | 'brake', value: number) => {
    pedalsRef.current[pedal] = value
  }, [])

  useEffect(() => {
    let frame = 0
    let lastAngle = Number.NaN
    let lastRotation = Number.NaN
    let lastCal = -1
    let lastFlat: boolean | null = null

    const tick = () => {
      frame = requestAnimationFrame(tick)
      const now = performance.now()
      const status = sensors.statusRef.current
      const up = status === 'active' ? sensors.upRef.current : null
      const scr = screenRef.current
      const physical: PhysicalOrientation | null = up ? classifyOrientation(up) : null
      // Physical orientation wins; the layout is only a fallback when the
      // sensors are missing or the phone is lying too flat to tell.
      const effective: PhysicalOrientation =
        physical ?? (scr.isLandscape ? 'landscape' : 'portrait')
      const roll = up && screenPlaneStrength(up) >= MIN_PLANE_STRENGTH ? rollFromUp(up) : null
      const flat = Boolean(up) && roll === null

      if (flat !== lastFlat) {
        lastFlat = flat
        setTooFlat(flat)
      }

      const held = (condition: boolean, ms: number) => {
        if (!condition) {
          holdSinceRef.current = 0
          return false
        }
        if (!holdSinceRef.current) holdSinceRef.current = now
        return now - holdSinceRef.current >= ms
      }

      switch (phaseRef.current) {
        case 'checking': {
          if (status === 'pending' || scr.width === 0) break
          setPhase(effective === 'landscape' ? 'need-portrait' : 'rotate')
          break
        }
        case 'need-portrait': {
          if (held(effective === 'portrait', PORTRAIT_HOLD_MS)) setPhase('rotate')
          break
        }
        case 'rotate': {
          const progress =
            roll === null ? (scr.isLandscape ? 90 : 0) : 90 - Math.abs(90 - Math.abs(roll))
          const rounded = Math.round(progress)
          if (rounded !== lastRotation) {
            lastRotation = rounded
            setRotationDeg(rounded)
          }
          // While iOS still waits for motion permission (or the first reading),
          // don't start from the layout alone: tilt steering would be lost.
          const canStart = status !== 'needs-permission' && status !== 'pending'
          if (held(canStart && effective === 'landscape', LANDSCAPE_HOLD_MS)) {
            const nextSide: 1 | -1 = up && roll !== null
              ? (up.x >= 0 ? 1 : -1)
              : scr.angle === 270 ? -1 : 1
            startCalibration(nextSide, status === 'active' ? 'tilt' : 'touch')
          }
          break
        }
        case 'calibrating': {
          const elapsed = now - calStartRef.current
          if (modeRef.current === 'touch') {
            const p = Math.min(1, elapsed / CALIBRATION_WINDOW_MS)
            if (p !== lastCal) setCalibration((lastCal = p))
            if (p >= 1) {
              touchAngleRef.current = 0
              setPhase('driving')
            }
            break
          }
          // Going back to portrait cancels the start sequence.
          if (physical === 'portrait') {
            setPhase('rotate')
            break
          }
          const samples = samplesRef.current
          if (roll !== null) samples.push({ t: now, roll })
          while (samples.length && now - samples[0].t > CALIBRATION_WINDOW_MS) samples.shift()
          const rolls = samples.map((s) => s.roll)
          const mean = rolls.length ? circularMeanDeg(rolls) : 0
          const steady =
            rolls.length > 5 &&
            now - samples[0].t > CALIBRATION_WINDOW_MS * 0.85 &&
            maxSpreadDeg(rolls, mean) <= CALIBRATION_TOLERANCE_DEG
          const p = Math.min(0.94, elapsed / CALIBRATION_WINDOW_MS)
          if (Math.abs(p - lastCal) > 0.02) setCalibration((lastCal = p))
          if (steady || elapsed > CALIBRATION_TIMEOUT_MS) {
            centreRef.current = rolls.length ? mean : sideRef.current * 90
            setCalibration(1)
            navigator.vibrate?.(40)
            setPhase('driving')
          }
          break
        }
        case 'driving': {
          let deg: number
          if (modeRef.current === 'tilt') {
            deg = roll !== null ? steeringFromRoll(roll, centreRef.current) : lastAngle || 0
          } else {
            deg = touchAngleRef.current
          }
          if (Math.abs(deg) < DEADZONE_DEG) deg = 0
          const range = rangeRef.current
          const rounded = Math.round(deg * 10) / 10
          if (rounded !== lastAngle) {
            lastAngle = rounded
            setAngle(rounded)
          }
          const detail: VolanteInput = {
            steering: Math.max(-1, Math.min(1, deg / range)),
            angle: deg,
            throttle: pedalsRef.current.throttle,
            brake: pedalsRef.current.brake,
          }
          // Integration point for a game or receiver running on this page.
          window.dispatchEvent(new CustomEvent<VolanteInput>('volante:input', { detail }))
          break
        }
      }
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [sensors.statusRef, sensors.upRef, screenRef, setPhase, startCalibration])

  const range = STEERING_RANGES[rangeIndex]

  return {
    phase,
    mode,
    side,
    screen,
    sensorStatus: sensors.status,
    requestSensorAccess: sensors.requestAccess,
    rotationDeg,
    calibration,
    angle,
    range,
    steering: Math.max(-1, Math.min(1, angle / range)),
    tooFlat,
    recalibrate,
    cycleRange,
    setTouchAngle,
    setPedal,
    startWithoutSensors,
  }
}
