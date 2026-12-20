# AGENTS.md

Guide for AI agents and developers working on **Modo Volante**, a client-only phone steering-wheel controller built on TanStack Start and deployed on Netlify. There is no backend, database or persisted data.

## Architecture

```
src/
├── lib/orientation.ts                # Pure math: device-frame "up" vector, roll, classification, steering, circular mean
├── hooks/
│   ├── use-motion-sensors.ts         # deviceorientation/devicemotion subscription, iOS permission, sensor status
│   └── use-screen-orientation.ts     # Layout orientation + fullscreen, orientation lock, wake lock helpers
├── components/volante/
│   ├── use-volante.ts                # State machine: checking → need-portrait → rotate → calibrating → driving
│   ├── start-screens.tsx             # Portrait start screens, rotate prompt, sensor fallback instructions
│   ├── driving-screen.tsx            # Full-screen landscape stage, HUD, pedals, calibration overlay
│   └── steering-wheel.tsx            # SVG wheel, optional drag-to-steer
├── routes/
│   ├── __root.tsx                    # HTML shell (lang=es, dark), mobile meta tags, fonts, manifest
│   ├── index.tsx                     # Device selection (VOLANTE); requests permissions in the tap
│   └── volante.tsx                   # Renders the screen for the current phase
└── styles.css                        # Theme variables (single dark theme), track texture, animations
```

## Non-obvious decisions

- **Physical vs. screen orientation.** All sensor math runs in the device frame (W3C axes). `upFromEuler(beta, gamma)` turns Euler angles into a gravity vector, which avoids gimbal jumps when the phone is upright. The roll inside the screen plane (`rollFromUp`) decides portrait vs. landscape and drives steering. The layout orientation (`useScreenOrientation`) is only used when sensors are missing or the phone is too flat (`MIN_PLANE_STRENGTH`).
- **Steering sign.** Positive = phone turned clockwise as seen by the driver = right. `steeringFromRoll(roll, centre) = wrap(centre - roll)`. The landscape side doesn't change this.
- **Rotation lock.** `LandscapeStage` rotates the driving view ±90° (towards the side the phone was turned, `side`) whenever the layout is portrait, so the wheel stays horizontal even if the OS doesn't rotate or flips back while steering.
- **Permissions need a tap.** iOS `DeviceOrientationEvent.requestPermission()` and `requestFullscreen()` both need a user tap, so they run synchronously in the VOLANTE tap on the home page. `use-motion-sensors` keeps the result in module scope across client navigation, and listeners re-subscribe when a pending prompt resolves. The rotate screen shows an "Activar sensores" button only if that didn't work. The flow doesn't auto-start from the layout while permission is still pending, so tilt steering isn't lost.
- **60 Hz without re-renders.** Sensor readings live in refs. One `requestAnimationFrame` loop in `use-volante` advances the state machine and sets React state only when a rounded value changes.
- **Integration point.** While driving, each frame sends `window` `CustomEvent('volante:input', { detail: { steering, angle, throttle, brake } })`.
- Pages render on the server first: never touch `window`, `navigator` or `screen` during render, only in effects and handlers.

## Conventions

- UI copy is Spanish. Display font: Chakra Petch (`font-display`); body: Barlow.
- Use theme variable classes (`bg-primary`, `text-muted-foreground`, …), not raw colors. The theme is dark-only (`<html class="dark">`).
- Components PascalCase, hooks/utilities camelCase, route files kebab-case, `@/` import alias.
- Tuning constants (hold times, calibration window/tolerance, deadzone, ranges) are at the top of `use-volante.ts`.
- `src/routeTree.gen.ts` is generated; don't edit it.

## Commands

```bash
pnpm dev        # Vite dev server on :3000
pnpm build      # Production build
pnpm typecheck  # tsc --noEmit
pnpm lint
```
