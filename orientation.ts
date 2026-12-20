/**
 * Pure math for the VOLANTE controller.
 *
 * Everything here works in the DEVICE frame (W3C convention, phone held in its
 * natural portrait position): +x points to the right edge, +y to the top edge,
 * +z out of the screen towards the user. Because the device frame never changes
 * when the browser rotates its layout, these values describe the PHYSICAL
 * rotation of the phone, independent of the on-screen orientation.
 */

export interface Vec3 {
  x: number
  y: number
  z: number
}

export type PhysicalOrientation = 'portrait' | 'landscape' | 'between'

const DEG = Math.PI / 180

/**
 * "Up" direction (opposite of gravity) in the device frame, derived from the
 * DeviceOrientationEvent Euler angles (intrinsic Z-X'-Y''). Unlike beta/gamma
 * themselves, this vector has no gimbal jumps when the phone is held upright.
 */
export function upFromEuler(betaDeg: number, gammaDeg: number): Vec3 {
  const b = betaDeg * DEG
  const g = gammaDeg * DEG
  return {
    x: -Math.cos(b) * Math.sin(g),
    y: Math.sin(b),
    z: Math.cos(b) * Math.cos(g),
  }
}

export function normalize(v: Vec3): Vec3 {
  const n = Math.hypot(v.x, v.y, v.z) || 1
  return { x: v.x / n, y: v.y / n, z: v.z / n }
}

/** How much of "up" lies in the screen plane: 1 = phone upright, 0 = lying flat. */
export function screenPlaneStrength(up: Vec3): number {
  return Math.hypot(up.x, up.y)
}

/**
 * Rotation of the phone inside the screen plane, relative to upright portrait.
 *   0°   → upright portrait
 *  +90°  → turned counter-clockwise (top edge to the left)
 *  -90°  → turned clockwise (top edge to the right)
 *  ±180° → upside-down portrait
 */
export function rollFromUp(up: Vec3): number {
  return Math.atan2(up.x, up.y) / DEG
}

/** Wraps any angle to the (-180, 180] range. */
export function wrapDeg(deg: number): number {
  let d = deg % 360
  if (d <= -180) d += 360
  if (d > 180) d -= 360
  return d
}

/** Minimum share of gravity that must lie in the screen plane to trust the roll. */
export const MIN_PLANE_STRENGTH = 0.42

/** Classifies the physical orientation; returns null when the phone is too flat to tell. */
export function classifyOrientation(up: Vec3): PhysicalOrientation | null {
  if (screenPlaneStrength(up) < MIN_PLANE_STRENGTH) return null
  const r = Math.abs(rollFromUp(up))
  if (r < 30 || r > 150) return 'portrait'
  if (r > 60 && r < 120) return 'landscape'
  return 'between'
}

/** Mean of angles in degrees, correct across the ±180° seam. */
export function circularMeanDeg(samples: number[]): number {
  let s = 0
  let c = 0
  for (const a of samples) {
    s += Math.sin(a * DEG)
    c += Math.cos(a * DEG)
  }
  return Math.atan2(s, c) / DEG
}

/** Largest angular distance of any sample from the given centre. */
export function maxSpreadDeg(samples: number[], centre: number): number {
  let max = 0
  for (const a of samples) max = Math.max(max, Math.abs(wrapDeg(a - centre)))
  return max
}

/**
 * Steering angle in degrees relative to the calibrated centre.
 * Positive = phone turned clockwise as seen by the driver = turn RIGHT.
 */
export function steeringFromRoll(roll: number, centreRoll: number): number {
  return wrapDeg(centreRoll - roll)
}
